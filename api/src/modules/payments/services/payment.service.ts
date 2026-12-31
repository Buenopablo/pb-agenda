import { randomUUID } from "node:crypto";
import { QueryFailedError, type DataSource } from "typeorm";

import { AppDataSource } from "../../../database/data-source.js";
import {
  Appointment,
  AppointmentStatus,
} from "../../appointments/entities/appointment.entity.js";
import {
  Payment,
  PaymentStatus,
  type GatewayPaymentStatus,
} from "../entities/payment.entity.js";
import { JuntosSeFazClient } from "../../../integrations/gateways/juntos-se-faz/juntos-se-faz.client.js";
import {
  GatewayRequestNotStartedError,
  InvalidPixResponseCode,
  InvalidPixResponseError,
  parseCreatePixResponse,
  parseGetPixResponse,
  type CreatePixResponse,
  type GetPixResponse,
} from "../../../integrations/gateways/juntos-se-faz/juntos-se-faz.types.js";
import { summarizeError } from "../../../shared/errors/safe-error-summary.js";

type PaymentGateway = Pick<JuntosSeFazClient, "createPix" | "getPix">;

export interface CreatePaymentResult {
  payment: Payment;
  created: boolean;
}

const APPOINTMENT_PAYMENT_UNIQUE_CONSTRAINT =
  "REL_9f49987820da519f855d04c82b";

const paymentStatusByGatewayStatus: Record<GatewayPaymentStatus, PaymentStatus> = {
  pending: PaymentStatus.PENDING,
  approved: PaymentStatus.APPROVED,
  declined: PaymentStatus.DECLINED,
  cancelled: PaymentStatus.CANCELLED,
  failed: PaymentStatus.FAILED,
};

const terminalPaymentStatuses = new Set<PaymentStatus>([
  PaymentStatus.APPROVED,
  PaymentStatus.DECLINED,
  PaymentStatus.CANCELLED,
  PaymentStatus.FAILED,
]);

const INACTIVE_APPOINTMENT_PAYMENT_ERROR =
  "Appointment is not available for payment";

function appointmentStatusByGatewayStatus(
  status: GatewayPaymentStatus,
): AppointmentStatus {
  switch (status) {
    case "approved":
      return AppointmentStatus.CONFIRMED;
    case "declined":
    case "cancelled":
    case "failed":
      return AppointmentStatus.CANCELLED;
    case "pending":
      return AppointmentStatus.PENDING;
    default:
      throw new Error("Unsupported gateway payment status");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAppointmentPaymentUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }

  const driverError: unknown = error.driverError;

  return (
    isRecord(driverError) &&
    driverError.code === "23505" &&
    driverError.constraint === APPOINTMENT_PAYMENT_UNIQUE_CONSTRAINT
  );
}

export class PaymentService {
  private repository;
  private gateway: PaymentGateway;
  private dataSource: DataSource;

  constructor(
    dataSource: DataSource = AppDataSource,
    gateway: PaymentGateway = new JuntosSeFazClient(),
  ) {
    this.dataSource = dataSource;
    this.repository = dataSource.getRepository(Payment);
    this.gateway = gateway;
  }

  async findById(id: string): Promise<Payment | null> {
    return this.repository.findOne({
      where: { id },
      relations: {
        appointment: true,
      },
    });
  }

  async syncStatus(id: string): Promise<Payment | null> {
    const payment = await this.repository.findOne({
      where: { id },
      relations: {
        appointment: true,
      },
    });

    if (!payment) {
      return null;
    }

    if (payment.gatewayPaymentId === null) {
      return payment;
    }

    let pix: GetPixResponse;

    try {
      const response: unknown = await this.gateway.getPix(
        payment.gatewayPaymentId,
      );
      pix = parseGetPixResponse(response);

      if (pix.id !== payment.gatewayPaymentId) {
        throw new InvalidPixResponseError(
          "Juntos Se Faz returned a different payment ID",
          InvalidPixResponseCode.GATEWAY_PAYMENT_ID_MISMATCH,
        );
      }

      if (
        pix.reference !== undefined &&
        pix.reference !== payment.reference
      ) {
        throw new InvalidPixResponseError(
          "Juntos Se Faz returned a different payment reference",
          InvalidPixResponseCode.GATEWAY_REFERENCE_MISMATCH,
        );
      }

      if (
        pix.amount !== undefined &&
        pix.amount !== Number(payment.amount)
      ) {
        throw new InvalidPixResponseError(
          "Juntos Se Faz returned a different payment amount",
          InvalidPixResponseCode.GATEWAY_AMOUNT_MISMATCH,
        );
      }

      if (pix.currency !== undefined && pix.currency !== "BRL") {
        throw new InvalidPixResponseError(
          "Juntos Se Faz returned a different payment currency",
          InvalidPixResponseCode.GATEWAY_CURRENCY_MISMATCH,
        );
      }
    } catch (error) {
      if (error instanceof InvalidPixResponseError) {
        console.warn(
          "Payment gateway response rejected during synchronization",
          {
            code: error.code,
            ...(error.formatDiagnostics
              ? { formatDiagnostics: error.formatDiagnostics }
              : {}),
          },
        );
      }

      throw error;
    }

    return this.dataSource.transaction(async (manager) => {
      const paymentRepository = manager.getRepository(Payment);
      const appointmentRepository = manager.getRepository(Appointment);
      const currentPayment = await paymentRepository.findOne({
        where: { id: payment.id },
        lock: { mode: "pessimistic_write" },
      });

      if (!currentPayment) {
        return null;
      }

      const currentAppointment = await appointmentRepository.findOne({
        where: { id: payment.appointment.id },
        lock: { mode: "pessimistic_write" },
      });

      if (!currentAppointment) {
        return null;
      }

      currentPayment.appointment = currentAppointment;

      currentPayment.gatewayStatus = pix.status;
      currentPayment.pixCode = pix.pix_code ?? currentPayment.pixCode;
      currentPayment.simulated = pix.simulated;

      if (currentPayment.status === PaymentStatus.APPROVED) {
        // An approval cannot regress, and synchronization cannot reopen a closed appointment.
        if (
          currentPayment.appointment.status !== AppointmentStatus.CANCELLED &&
          currentPayment.appointment.status !== AppointmentStatus.COMPLETED
        ) {
          currentPayment.appointment.status = AppointmentStatus.CONFIRMED;
        }
      } else if (terminalPaymentStatuses.has(currentPayment.status)) {
        if (pix.status === "approved") {
          currentPayment.status = PaymentStatus.APPROVED;
          if (
            currentPayment.appointment.status !== AppointmentStatus.COMPLETED
          ) {
            currentPayment.appointment.status = AppointmentStatus.CANCELLED;
          }
          console.warn(
            "Gateway approval received after a terminal local payment status; appointment remains closed for manual review",
            {
              paymentId: currentPayment.id,
              appointmentId: currentPayment.appointment.id,
            },
          );
        } else if (
          currentPayment.appointment.status !== AppointmentStatus.COMPLETED
        ) {
          currentPayment.appointment.status = AppointmentStatus.CANCELLED;
        }
      } else {
        currentPayment.status = paymentStatusByGatewayStatus[pix.status];
        if (
          currentPayment.appointment.status === AppointmentStatus.CANCELLED ||
          currentPayment.appointment.status === AppointmentStatus.COMPLETED
        ) {
          if (pix.status === "approved") {
            console.warn(
              "Gateway approval received for a closed appointment; it remains closed for manual review",
              {
                paymentId: currentPayment.id,
                appointmentId: currentPayment.appointment.id,
              },
            );
          }
        } else {
          currentPayment.appointment.status = appointmentStatusByGatewayStatus(
            pix.status,
          );
        }
      }

      await appointmentRepository.save(currentPayment.appointment);
      return paymentRepository.save(currentPayment);
    });
  }

  async create(appointmentId: string): Promise<CreatePaymentResult> {
    const reference = `PB-AGENDA-${randomUUID()}`;
    let intent: Payment;
    let createdIntent = false;

    try {
      intent = await this.dataSource.transaction(async (manager) => {
        const appointmentRepository = manager.getRepository(Appointment);
        const paymentRepository = manager.getRepository(Payment);
        const appointment = await appointmentRepository.findOne({
          where: { id: appointmentId },
          lock: { mode: "pessimistic_write" },
        });

        if (!appointment) {
          throw new Error("Appointment not found");
        }

        const existingPayment = await paymentRepository.findOne({
          where: { appointment: { id: appointmentId } },
          relations: { appointment: true },
        });

        if (existingPayment) {
          return existingPayment;
        }

        if (
          appointment.status === AppointmentStatus.CANCELLED ||
          appointment.status === AppointmentStatus.COMPLETED
        ) {
          throw new Error(INACTIVE_APPOINTMENT_PAYMENT_ERROR);
        }

        const payment = paymentRepository.create({
          appointment,
          amount: appointment.price,
          gatewayPaymentId: null,
          reference,
          pixCode: null,
          status: PaymentStatus.CREATING,
          gatewayStatus: null,
        });

        const savedPayment = await paymentRepository.save(payment);
        createdIntent = true;
        return savedPayment;
      });
    } catch (error) {
      if (!isAppointmentPaymentUniqueViolation(error)) {
        throw error;
      }

      const payment = await this.findByAppointmentId(appointmentId);
      if (payment) {
        return { payment, created: false };
      }

      throw error;
    }

    if (!createdIntent) {
      return { payment: intent, created: false };
    }

    const appointment = intent.appointment;

    let pix: CreatePixResponse;
    try {
      const response: unknown = await this.gateway.createPix({
        amount: Number(appointment.price),
        currency: "BRL",
        reference,
        method: "pix",
        description: `Pagamento do agendamento ${appointment.id}`,
      });
      pix = parseCreatePixResponse(response);

      if (pix.reference !== reference) {
        throw new InvalidPixResponseError(
          "Juntos Se Faz returned a different payment reference",
        );
      }
    } catch (error) {
      if (error instanceof GatewayRequestNotStartedError) {
        return {
          payment: await this.failBeforeGatewayRequest(intent),
          created: true,
        };
      }

      console.warn("Pix creation result is unknown", {
        paymentId: intent.id,
        ...summarizeError(error),
      });

      intent.status = PaymentStatus.UNKNOWN;
      intent.gatewayStatus = null;
      intent.gatewayPaymentId = null;
      intent.pixCode = null;

      return {
        payment: await this.repository.save(intent),
        created: true,
      };
    }

    return {
      payment: await this.persistGatewayResponse(intent, appointment, pix),
      created: true,
    };
  }

  private async findByAppointmentId(
    appointmentId: string,
  ): Promise<Payment | null> {
    return this.repository.findOne({
      where: { appointment: { id: appointmentId } },
      relations: { appointment: true },
    });
  }

  private async failBeforeGatewayRequest(intent: Payment): Promise<Payment> {
    return this.dataSource.transaction(async (manager) => {
      const paymentRepository = manager.getRepository(Payment);
      const appointmentRepository = manager.getRepository(Appointment);

      intent.status = PaymentStatus.FAILED;
      intent.gatewayStatus = null;
      intent.gatewayPaymentId = null;
      intent.pixCode = null;
      intent.appointment.status = AppointmentStatus.CANCELLED;

      await appointmentRepository.save(intent.appointment);
      return paymentRepository.save(intent);
    });
  }

  private async persistGatewayResponse(
    intent: Payment,
    appointment: Appointment,
    pix: CreatePixResponse,
  ): Promise<Payment> {
    return this.dataSource.transaction(async (manager) => {
      const paymentRepository = manager.getRepository(Payment);
      const appointmentRepository = manager.getRepository(Appointment);

      intent.gatewayPaymentId = pix.id;
      intent.reference = pix.reference;
      intent.pixCode = pix.pix_code ?? null;
      intent.status = paymentStatusByGatewayStatus[pix.status];
      intent.gatewayStatus = pix.status;
      intent.simulated = pix.simulated;

      appointment.status = appointmentStatusByGatewayStatus(pix.status);

      await appointmentRepository.save(appointment);
      return paymentRepository.save(intent);
    });
  }
}
