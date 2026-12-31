import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import { TestDataSource } from "../../database/test-data-source.js";
import { Customer } from "../../../src/modules/customers/entities/customer.entity.js";
import { Service } from "../../../src/modules/services/entities/service.entity.js";
import { Appointment } from "../../../src/modules/appointments/entities/appointment.entity.js";
import {
  Payment,
  PaymentStatus,
} from "../../../src/modules/payments/entities/payment.entity.js";
import { PaymentService } from "../../../src/modules/payments/services/payment.service.js";
import type {
  CreatePixRequest,
  PixResponse,
} from "../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.types.js";

function createPixResponse(overrides: Partial<PixResponse> = {}): PixResponse {
  return {
    id: "gateway-payment-123",
    amount: 250,
    currency: "BRL",
    reference: "PB-AGENDA-TEST",
    type: "pix",
    status: "pending",
    environment: "staging",
    simulated: true,
    created_at: new Date().toISOString(),
    pix_code: "000201-test-pix-code",
    ...overrides,
  };
}

function createGateway(initialResponse = createPixResponse()) {
  return {
    createPix: jest.fn(
      async (_data: CreatePixRequest): Promise<PixResponse> => initialResponse,
    ),
    getPix: jest.fn(
      async (_id: string): Promise<PixResponse> => initialResponse,
    ),
  };
}

describe("PaymentService integration", () => {
  let appointment: Appointment;

  beforeAll(async () => {
    await TestDataSource.initialize();
    await TestDataSource.runMigrations();
  });

  beforeEach(async () => {
    await TestDataSource.query(
      `TRUNCATE TABLE "payments", "appointments", "customers", "services"
       RESTART IDENTITY CASCADE`,
    );

    const customerRepository = TestDataSource.getRepository(Customer);
    const serviceRepository = TestDataSource.getRepository(Service);
    const appointmentRepository = TestDataSource.getRepository(Appointment);

    const customer = await customerRepository.save(
      customerRepository.create({
        name: "Cliente de Teste",
        email: "cliente.teste@example.com",
        phone: "48999999999",
      }),
    );

    const service = await serviceRepository.save(
      serviceRepository.create({
        name: "Higienização de sofá",
        description: "Serviço utilizado nos testes de integração",
        price: "250.00",
        durationMinutes: 120,
        active: true,
      }),
    );

    appointment = await appointmentRepository.save(
      appointmentRepository.create({
        customer,
        service,
        scheduledAt: new Date("2027-01-15T14:00:00.000Z"),
        price: "250.00",
      }),
    );
  });

  afterAll(async () => {
    if (TestDataSource.isInitialized) {
      await TestDataSource.destroy();
    }
  });

  it("creates and persists a payment through the gateway", async () => {
    const gatewayResponse = createPixResponse();
    const gateway = createGateway(gatewayResponse);
    const paymentService = new PaymentService(TestDataSource, gateway);

    const payment = await paymentService.create(appointment.id);

    expect(gateway.createPix).toHaveBeenCalledTimes(1);
    expect(gateway.createPix).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 250,
        currency: "BRL",
        method: "pix",
        description: `Pagamento do agendamento ${appointment.id}`,
      }),
    );

    const request = gateway.createPix.mock.calls[0][0];

    expect(request.reference).toMatch(/^PB-AGENDA-/);

    const savedPayment = await TestDataSource.getRepository(Payment).findOne({
      where: { id: payment.id },
      relations: { appointment: true },
    });

    expect(savedPayment).not.toBeNull();
    expect(savedPayment?.appointment.id).toBe(appointment.id);
    expect(savedPayment?.amount).toBe("250.00");
    expect(savedPayment?.gatewayPaymentId).toBe(gatewayResponse.id);
    expect(savedPayment?.reference).toBe(gatewayResponse.reference);
    expect(savedPayment?.pixCode).toBe(gatewayResponse.pix_code);
    expect(savedPayment?.status).toBe(PaymentStatus.PENDING);
    expect(savedPayment?.simulated).toBe(true);
  });

  it("throws when the appointment does not exist", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    await expect(
      paymentService.create("00000000-0000-4000-8000-000000000000"),
    ).rejects.toThrow("Appointment not found");

    expect(gateway.createPix).not.toHaveBeenCalled();
  });

  it("prevents creating a second payment for the same appointment", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    await paymentService.create(appointment.id);

    await expect(paymentService.create(appointment.id)).rejects.toThrow(
      "Payment already exists for this appointment",
    );

    expect(gateway.createPix).toHaveBeenCalledTimes(1);
  });

  it("finds a payment by ID including its appointment", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const createdPayment = await paymentService.create(appointment.id);
    const foundPayment = await paymentService.findById(createdPayment.id);

    expect(foundPayment).not.toBeNull();
    expect(foundPayment?.id).toBe(createdPayment.id);
    expect(foundPayment?.appointment.id).toBe(appointment.id);
  });

  it("returns null when the payment does not exist", async () => {
    const paymentService = new PaymentService(TestDataSource, createGateway());

    const payment = await paymentService.findById(
      "00000000-0000-4000-8000-000000000000",
    );

    expect(payment).toBeNull();
  });

  it("synchronizes payment status and Pix code from the gateway", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const createdPayment = await paymentService.create(appointment.id);

    gateway.getPix.mockResolvedValue(
      createPixResponse({
        id: createdPayment.gatewayPaymentId,
        reference: createdPayment.reference,
        status: "approved",
        simulated: false,
        pix_code: "updated-pix-code",
      }),
    );

    const updatedPayment = await paymentService.syncStatus(createdPayment.id);

    expect(gateway.getPix).toHaveBeenCalledWith(
      createdPayment.gatewayPaymentId,
    );
    expect(updatedPayment?.status).toBe(PaymentStatus.APPROVED);
    expect(updatedPayment?.pixCode).toBe("updated-pix-code");
    expect(updatedPayment?.simulated).toBe(false);

    const persistedPayment = await TestDataSource.getRepository(
      Payment,
    ).findOneBy({
      id: createdPayment.id,
    });

    expect(persistedPayment?.status).toBe(PaymentStatus.APPROVED);
    expect(persistedPayment?.pixCode).toBe("updated-pix-code");
  });

  it("preserves the existing Pix code when the gateway does not return one", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const createdPayment = await paymentService.create(appointment.id);

    gateway.getPix.mockResolvedValue(
      createPixResponse({
        status: "pending",
        pix_code: undefined,
      }),
    );

    const updatedPayment = await paymentService.syncStatus(createdPayment.id);

    expect(updatedPayment?.pixCode).toBe(createdPayment.pixCode);
  });

  it("returns null when synchronizing a payment that does not exist", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const result = await paymentService.syncStatus(
      "00000000-0000-4000-8000-000000000000",
    );

    expect(result).toBeNull();
    expect(gateway.getPix).not.toHaveBeenCalled();
  });

  it("does not update the local payment when the gateway request fails", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const createdPayment = await paymentService.create(appointment.id);

    gateway.getPix.mockRejectedValue(new Error("Gateway unavailable"));

    await expect(paymentService.syncStatus(createdPayment.id)).rejects.toThrow(
      "Gateway unavailable",
    );

    const persistedPayment = await TestDataSource.getRepository(
      Payment,
    ).findOneBy({
      id: createdPayment.id,
    });

    expect(persistedPayment?.status).toBe(PaymentStatus.PENDING);
    expect(persistedPayment?.pixCode).toBe(createdPayment.pixCode);
  });

  it("documents the Staging inconsistency when an approved payment later returns pending", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const createdPayment = await paymentService.create(appointment.id);

    gateway.getPix.mockResolvedValueOnce(
      createPixResponse({
        status: "approved",
      }),
    );

    const approvedPayment = await paymentService.syncStatus(createdPayment.id);

    expect(approvedPayment?.status).toBe(PaymentStatus.APPROVED);

    gateway.getPix.mockResolvedValueOnce(
      createPixResponse({
        status: "pending",
      }),
    );

    const subsequentPayment = await paymentService.syncStatus(
      createdPayment.id,
    );

    // Documenta o comportamento atual observado no Staging:
    // Um pagamento aprovado permanece aprovado mesmo que o Staging retorne pending.
    expect(subsequentPayment?.status).toBe(PaymentStatus.APPROVED);
  });
});
