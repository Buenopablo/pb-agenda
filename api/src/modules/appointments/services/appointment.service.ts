import {
  Between,
  In,
  LessThanOrEqual,
  type DataSource,
  type Repository,
} from "typeorm";
import { AppDataSource } from "../../../database/data-source.js";
import { Service } from "../../services/entities/service.entity.js";
import { Payment } from "../../payments/entities/payment.entity.js";
import { AppointmentStatus } from "../entities/appointment.entity.js";
import { Appointment } from "../entities/appointment.entity.js";
import { Customer } from "../../customers/entities/customer.entity.js";

const OPENING_HOUR = 8;
const CLOSING_HOUR = 18;
const SLOT_INTERVAL_MINUTES = 30;
const MINIMUM_ADVANCE_MS = 3 * 60 * 60 * 1000;
const UNPAID_APPOINTMENT_EXPIRATION_MS = 10 * 60 * 1000;
const TIMEZONE_OFFSET = "-03:00";
const APPOINTMENT_LOCK_NAMESPACE = 0x50424147;

export class AppointmentService {
  private readonly repository: Repository<Appointment>;
  private readonly dataSource: DataSource;

  constructor(dataSource: DataSource = AppDataSource) {
    this.dataSource = dataSource;
    this.repository = dataSource.getRepository(Appointment);
  }

  async findAll(): Promise<Appointment[]> {
    return this.repository.find({
      relations: {
        customer: true,
        service: true,
      },
      order: {
        scheduledAt: "ASC",
      },
    });
  }

  async findById(id: string): Promise<Appointment | null> {
    return this.repository.findOne({
      where: { id },
      relations: {
        customer: true,
        service: true,
      },
    });
  }

  async expireUnpaidAppointments(now = new Date()): Promise<number> {
    const expirationThreshold = new Date(
      now.getTime() - UNPAID_APPOINTMENT_EXPIRATION_MS,
    );
    const candidates = await this.repository.find({
      where: {
        status: AppointmentStatus.PENDING,
        createdAt: LessThanOrEqual(expirationThreshold),
      },
      select: { id: true },
    });

    let expiredCount = 0;

    for (const candidate of candidates) {
      const expired = await this.dataSource.transaction(async (manager) => {
        const appointmentRepository = manager.getRepository(Appointment);
        const paymentRepository = manager.getRepository(Payment);
        const appointment = await appointmentRepository.findOne({
          where: { id: candidate.id },
          lock: { mode: "pessimistic_write" },
        });

        if (
          !appointment ||
          appointment.status !== AppointmentStatus.PENDING ||
          appointment.createdAt.getTime() > expirationThreshold.getTime()
        ) {
          return false;
        }

        const payment = await paymentRepository.findOne({
          where: { appointment: { id: appointment.id } },
          select: { id: true },
        });

        if (payment) {
          return false;
        }

        appointment.status = AppointmentStatus.CANCELLED;
        await appointmentRepository.save(appointment);
        return true;
      });

      if (expired) {
        expiredCount += 1;
      }
    }

    return expiredCount;
  }

  private getDateRange(date: string): {
    start: Date;
    end: Date;
  } {
    const start = new Date(`${date}T00:00:00${TIMEZONE_OFFSET}`);
    const end = new Date(`${date}T23:59:59.999${TIMEZONE_OFFSET}`);

    return { start, end };
  }

  private isBusinessDay(date: string): boolean {
    const parsedDate = new Date(`${date}T12:00:00${TIMEZONE_OFFSET}`);
    const day = parsedDate.getUTCDay();

    return day >= 1 && day <= 6;
  }

  private isValidDate(date: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return false;
    }

    const parsedDate = new Date(`${date}T12:00:00${TIMEZONE_OFFSET}`);

    return (
      !Number.isNaN(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === date
    );
  }

  private async findAppointmentsByDate(
    date: string,
    repository: Repository<Appointment> = this.repository,
  ): Promise<Appointment[]> {
    const { start, end } = this.getDateRange(date);

    return repository.find({
      where: {
        scheduledAt: Between(start, end),
        status: In([AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]),
      },
      relations: {
        service: true,
      },
    });
  }

  async getAvailability(date: string, serviceId: string): Promise<string[]> {
    if (!this.isValidDate(date) || !this.isBusinessDay(date)) {
      return [];
    }

    const serviceRepository = this.dataSource.getRepository(Service);

    const service = await serviceRepository.findOne({
      where: {
        id: serviceId,
        active: true,
      },
    });

    if (!service) {
      throw new Error("Service not found");
    }

    const appointments = await this.findAppointmentsByDate(date);
    const availableSlots: string[] = [];

    const openingTime = OPENING_HOUR * 60;
    const closingTime = CLOSING_HOUR * 60;

    for (
      let startMinutes = openingTime;
      startMinutes + service.durationMinutes <= closingTime;
      startMinutes += SLOT_INTERVAL_MINUTES
    ) {
      const endMinutes = startMinutes + service.durationMinutes;

      const scheduledAt = new Date(
        `${date}T${String(Math.floor(startMinutes / 60)).padStart(2, "0")}:${String(startMinutes % 60).padStart(2, "0")}:00${TIMEZONE_OFFSET}`,
      );

      const candidateEnd = new Date(
        scheduledAt.getTime() + service.durationMinutes * 60_000,
      );

      const hasConflict = appointments.some((appointment) => {
        const appointmentStart = appointment.scheduledAt.getTime();
        const appointmentEnd =
          appointmentStart + appointment.service.durationMinutes * 60_000;

        return (
          scheduledAt.getTime() < appointmentEnd &&
          candidateEnd.getTime() > appointmentStart
        );
      });

      if (!hasConflict && endMinutes <= closingTime) {
        availableSlots.push(scheduledAt.toISOString());
      }
    }

    return availableSlots;
  }

  async create(data: {
    customerId: string;
    serviceId: string;
    scheduledAt: Date;
  }): Promise<Appointment> {
    const customerRepository = this.dataSource.getRepository(Customer);

    const customer = await customerRepository.findOne({
      where: { id: data.customerId },
    });

    if (!customer) {
      throw new Error("Customer not found");
    }

    const serviceRepository = this.dataSource.getRepository(Service);

    const service = await serviceRepository.findOne({
      where: {
        id: data.serviceId,
        active: true,
      },
    });

    if (!service) {
      throw new Error("Service not found");
    }

    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(data.scheduledAt);

    if (!this.isValidDate(date) || !this.isBusinessDay(date)) {
      throw new Error("Invalid appointment date");
    }

    if (data.scheduledAt.getTime() - Date.now() < MINIMUM_ADVANCE_MS) {
      throw new Error("Invalid appointment time");
    }

    const localTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(data.scheduledAt);

    const [hour, minute] = localTime.split(":").map(Number);
    const startMinutes = hour * 60 + minute;
    const endMinutes = startMinutes + service.durationMinutes;

    if (
      minute % SLOT_INTERVAL_MINUTES !== 0 ||
      data.scheduledAt.getUTCSeconds() !== 0 ||
      data.scheduledAt.getUTCMilliseconds() !== 0 ||
      startMinutes < OPENING_HOUR * 60 ||
      endMinutes > CLOSING_HOUR * 60
    ) {
      throw new Error("Invalid appointment time");
    }

    const candidateStart = data.scheduledAt.getTime();
    const candidateEnd = candidateStart + service.durationMinutes * 60_000;
    const dateKey = Number(date.replaceAll("-", ""));

    return this.dataSource.transaction(async (manager) => {
      await manager.query(
        "SELECT pg_advisory_xact_lock($1::integer, $2::integer)",
        [APPOINTMENT_LOCK_NAMESPACE, dateKey],
      );

      const appointmentRepository = manager.getRepository(Appointment);
      const appointments = await this.findAppointmentsByDate(
        date,
        appointmentRepository,
      );

      const hasConflict = appointments.some((appointment) => {
        const appointmentStart = appointment.scheduledAt.getTime();
        const appointmentEnd =
          appointmentStart + appointment.service.durationMinutes * 60_000;

        return (
          candidateStart < appointmentEnd && candidateEnd > appointmentStart
        );
      });

      if (hasConflict) {
        throw new Error("Appointment time unavailable");
      }

      const appointment = appointmentRepository.create({
        customer: { id: customer.id },
        service: { id: service.id },
        scheduledAt: data.scheduledAt,
        price: service.price,
      });

      return appointmentRepository.save(appointment);
    });
  }
}
