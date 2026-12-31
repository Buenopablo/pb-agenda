import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";

import { AppDataSource } from "../../../database/data-source.js";
import { Appointment } from "../../appointments/entities/appointment.entity.js";
import { Payment, PaymentStatus } from "../entities/payment.entity.js";
import { JuntosSeFazClient } from "../../../integrations/gateways/juntos-se-faz/juntos-se-faz.client.js";

type PaymentGateway = Pick<JuntosSeFazClient, "createPix" | "getPix">;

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

    const pix = await this.gateway.getPix(payment.gatewayPaymentId);

    // Um pagamento aprovado não pode voltar para pendente.
    if (payment.status !== "approved") {
      payment.status = pix.status as PaymentStatus;
    }

    payment.pixCode = pix.pix_code ?? payment.pixCode;
    payment.simulated = pix.simulated;

    return this.repository.save(payment);
  }

  async create(appointmentId: string): Promise<Payment> {
    const appointmentRepository = this.dataSource.getRepository(Appointment);

    const appointment = await appointmentRepository.findOne({
      where: { id: appointmentId },
    });

    if (!appointment) {
      throw new Error("Appointment not found");
    }

    const existingPayment = await this.repository.findOne({
      where: { appointment: { id: appointmentId } },
    });

    if (existingPayment) {
      throw new Error("Payment already exists for this appointment");
    }

    const reference = `PB-AGENDA-${randomUUID()}`;

    const pix = await this.gateway.createPix({
      amount: Number(appointment.price),
      currency: "BRL",
      reference,
      method: "pix",
      description: `Pagamento do agendamento ${appointment.id}`,
    });

    const payment = this.repository.create({
      appointment,
      amount: appointment.price,
      gatewayPaymentId: pix.id,
      reference: pix.reference,
      pixCode: pix.pix_code ?? null,
      status: pix.status as PaymentStatus,
      simulated: pix.simulated,
    });

    return this.repository.save(payment);
  }
}
