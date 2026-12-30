import { AppDataSource } from "../../../database/data-source.js";
import { Service } from "../../services/entities/service.entity.js";
import { Appointment } from "../entities/appointment.entity.js";
import { Customer } from "../../customers/entities/customer.entity.js";

export class AppointmentService {
  private repository = AppDataSource.getRepository(Appointment);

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
      where: {
        id,
      },
      relations: {
        customer: true,
        service: true,
      },
    });
  }

  async create(data: {
    customerId: string;
    serviceId: string;
    scheduledAt: Date;
  }): Promise<Appointment> {
    const customerRepository = AppDataSource.getRepository(Customer);

    const customer = await customerRepository.findOne({
      where: {
        id: data.customerId,
      },
    });

    if (!customer) {
      throw new Error("Customer not found");
    }
    const serviceRepository = AppDataSource.getRepository(Service);

    const service = await serviceRepository.findOne({
      where: {
        id: data.serviceId,
        active: true,
      },
    });

    if (!service) {
      throw new Error("Service not found");
    }

    const appointment = this.repository.create({
      customer: {
        id: data.customerId,
      },
      service: {
        id: service.id,
      },
      scheduledAt: data.scheduledAt,
      price: service.price,
    });

    return this.repository.save(appointment);
  }
}
