import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "@jest/globals";

import { QueryFailedError, type DeepPartial, type FindOneOptions } from "typeorm";

import { AppDataSource } from "../../../src/database/data-source.js";
import { Appointment } from "../../../src/modules/appointments/entities/appointment.entity.js";
import {
  Payment,
  PaymentStatus,
} from "../../../src/modules/payments/entities/payment.entity.js";
import { PaymentService } from "../../../src/modules/payments/services/payment.service.js";
import { JuntosSeFazClient } from "../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.client.js";
import {
  InvalidPixResponseCode,
  InvalidPixResponseError,
  type CreatePixResponse,
  type GetPixResponse,
} from "../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.types.js";

const mockPaymentRepository = {
  findOne:
    jest.fn<(options: FindOneOptions<Payment>) => Promise<Payment | null>>(),
  create: jest.fn<(entityLike: DeepPartial<Payment>) => Payment>(),
  save: jest.fn<(payment: Payment) => Promise<Payment>>(),
};

const mockAppointmentRepository = {
  findOne:
    jest.fn<
      (options: FindOneOptions<Appointment>) => Promise<Appointment | null>
    >(),
  save: jest.fn<(appointment: Appointment) => Promise<Appointment>>(),
};

const mockGateway = {
  getPix: jest.fn<(id: string) => Promise<GetPixResponse>>(),
  createPix:
    jest.fn<
      (data: {
        amount: number;
        currency: "BRL";
        reference: string;
        method: "pix";
        description?: string;
      }) => Promise<CreatePixResponse>
    >(),
};

describe("PaymentService", () => {
  let paymentService: PaymentService;
  let getRepositorySpy: ReturnType<typeof jest.spyOn>;
  let transactionSpy: ReturnType<typeof jest.spyOn>;

  beforeEach(() => {
    jest.clearAllMocks();

    getRepositorySpy = jest
      .spyOn(AppDataSource, "getRepository")
      .mockReturnValue(mockPaymentRepository as never);

    transactionSpy = jest
      .spyOn(AppDataSource, "transaction")
      .mockImplementation(async (runInTransaction) => {
        const manager = {
          getRepository: (entity: unknown) =>
            entity === Appointment
              ? mockAppointmentRepository
              : mockPaymentRepository,
        };

        return runInTransaction(manager as never) as never;
      });

    jest
      .spyOn(JuntosSeFazClient.prototype, "getPix")
      .mockImplementation(mockGateway.getPix);

    jest
      .spyOn(JuntosSeFazClient.prototype, "createPix")
      .mockImplementation(mockGateway.createPix);

    paymentService = new PaymentService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("findById", () => {
    it("should return a payment with its appointment", async () => {
      const payment = {
        id: "payment-1",
        appointment: { id: "appointment-1" },
      } as Payment;

      mockPaymentRepository.findOne.mockResolvedValue(payment);

      const result = await paymentService.findById("payment-1");

      expect(result).toEqual(payment);
      expect(mockPaymentRepository.findOne).toHaveBeenCalledWith({
        where: { id: "payment-1" },
        relations: { appointment: true },
      });
    });

    it("should return null when payment does not exist", async () => {
      mockPaymentRepository.findOne.mockResolvedValue(null);

      const result = await paymentService.findById("invalid-id");

      expect(result).toBeNull();
    });

    it("should propagate repository errors", async () => {
      mockPaymentRepository.findOne.mockRejectedValue(
        new Error("Database error"),
      );

      await expect(paymentService.findById("payment-1")).rejects.toThrow(
        "Database error",
      );
    });
  });

  describe("syncStatus", () => {
    const payment = {
      id: "payment-1",
      appointment: {
        id: "appointment-1",
        status: "pending",
      } as Appointment,
      gatewayPaymentId: "gateway-1",
      reference: "PB-AGENDA-123",
      amount: "150.00",
      status: PaymentStatus.PENDING,
      pixCode: "old-pix-code",
      simulated: true,
    } as Payment;

    const pixResponse: CreatePixResponse = {
      id: "gateway-1",
      amount: 150,
      currency: "BRL",
      reference: "PB-AGENDA-123",
      type: "pix",
      status: "approved",
      environment: "staging",
      simulated: true,
      created_at: "2026-12-30T10:00:00.000Z",
      pix_code: "new-pix-code",
    };

    beforeEach(() => {
      mockAppointmentRepository.findOne.mockResolvedValue(payment.appointment);
    });

    it("should return null when payment does not exist", async () => {
      mockPaymentRepository.findOne.mockResolvedValue(null);

      const result = await paymentService.syncStatus("invalid-id");

      expect(result).toBeNull();
      expect(mockGateway.getPix).not.toHaveBeenCalled();
      expect(mockPaymentRepository.save).not.toHaveBeenCalled();
    });

    it("should synchronize payment status and Pix code", async () => {
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockResolvedValue(pixResponse);

      mockPaymentRepository.save.mockImplementation(
        async (savedPayment) => savedPayment,
      );

      const result = await paymentService.syncStatus("payment-1");

      expect(result).not.toBeNull();

      if (!result) {
        throw new Error("Expected payment to be returned");
      }

      expect(result.status).toBe(PaymentStatus.APPROVED);
      expect(result.pixCode).toBe("new-pix-code");
      expect(result.simulated).toBe(true);
      expect(mockPaymentRepository.save).toHaveBeenCalledWith(result);
      expect(mockPaymentRepository.findOne).toHaveBeenNthCalledWith(2, {
        where: { id: "payment-1" },
        lock: { mode: "pessimistic_write" },
      });
      expect(mockAppointmentRepository.findOne).toHaveBeenCalledWith({
        where: { id: "appointment-1" },
        lock: { mode: "pessimistic_write" },
      });
    });

    it("should preserve existing Pix code when gateway does not return one", async () => {
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockResolvedValue({
        ...pixResponse,
        pix_code: undefined,
      });

      mockPaymentRepository.save.mockImplementation(
        async (savedPayment) => savedPayment,
      );

      const result = await paymentService.syncStatus("payment-1");

      expect(result?.pixCode).toBe("old-pix-code");
    });

    it("should update simulated flag from gateway response", async () => {
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockResolvedValue({
        ...pixResponse,
        simulated: false,
      });

      mockPaymentRepository.save.mockImplementation(
        async (savedPayment) => savedPayment,
      );

      const result = await paymentService.syncStatus("payment-1");

      expect(result?.simulated).toBe(false);
    });

    it("should classify and safely log an invalid response format", async () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockRejectedValue(
        new InvalidPixResponseError(
          undefined,
          InvalidPixResponseCode.INVALID_RESPONSE_FORMAT,
          {
            responseType: "object",
            missingFields: ["reference"],
            invalidFields: [],
          },
        ),
      );

      await expect(paymentService.syncStatus("payment-1")).rejects.toMatchObject({
        code: InvalidPixResponseCode.INVALID_RESPONSE_FORMAT,
      });

      expect(warnSpy).toHaveBeenCalledWith(
        "Payment gateway response rejected during synchronization",
        {
          code: InvalidPixResponseCode.INVALID_RESPONSE_FORMAT,
          formatDiagnostics: {
            responseType: "object",
            missingFields: ["reference"],
            invalidFields: [],
          },
        },
      );
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain("payment-1");
    });

    it("should classify and safely log a gateway payment ID mismatch", async () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockResolvedValue({
        ...pixResponse,
        id: "remote-payment-id",
      });

      await expect(paymentService.syncStatus("payment-1")).rejects.toMatchObject({
        code: InvalidPixResponseCode.GATEWAY_PAYMENT_ID_MISMATCH,
      });

      expect(warnSpy).toHaveBeenCalledWith(
        "Payment gateway response rejected during synchronization",
        {
          code: InvalidPixResponseCode.GATEWAY_PAYMENT_ID_MISMATCH,
        },
      );
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain("remote-payment-id");
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain("payment-1");
    });

    it("should classify and safely log a gateway reference mismatch", async () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockResolvedValue({
        ...pixResponse,
        reference: "remote-reference",
      });

      await expect(paymentService.syncStatus("payment-1")).rejects.toMatchObject({
        code: InvalidPixResponseCode.GATEWAY_REFERENCE_MISMATCH,
      });

      expect(warnSpy).toHaveBeenCalledWith(
        "Payment gateway response rejected during synchronization",
        {
          code: InvalidPixResponseCode.GATEWAY_REFERENCE_MISMATCH,
        },
      );
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain("remote-reference");
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain("payment-1");
    });

    it("should reject an optional gateway amount that differs from the local payment", async () => {
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockResolvedValue({
        ...pixResponse,
        amount: 200,
      });

      await expect(paymentService.syncStatus("payment-1")).rejects.toMatchObject({
        code: InvalidPixResponseCode.GATEWAY_AMOUNT_MISMATCH,
      });
      expect(mockPaymentRepository.save).not.toHaveBeenCalled();
    });

    it("should reject an optional gateway currency that differs from BRL", async () => {
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockResolvedValue({
        ...pixResponse,
        currency: "USD",
      });

      await expect(paymentService.syncStatus("payment-1")).rejects.toMatchObject({
        code: InvalidPixResponseCode.GATEWAY_CURRENCY_MISMATCH,
      });
      expect(mockPaymentRepository.save).not.toHaveBeenCalled();
    });

    it("should propagate gateway errors", async () => {
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockRejectedValue(new Error("Gateway unavailable"));

      await expect(paymentService.syncStatus("payment-1")).rejects.toThrow(
        "Gateway unavailable",
      );

      expect(mockPaymentRepository.save).not.toHaveBeenCalled();
    });

    it("should propagate repository save errors", async () => {
      mockPaymentRepository.findOne.mockResolvedValue({ ...payment });
      mockGateway.getPix.mockResolvedValue(pixResponse);
      mockPaymentRepository.save.mockRejectedValue(
        new Error("Database save error"),
      );

      await expect(paymentService.syncStatus("payment-1")).rejects.toThrow(
        "Database save error",
      );
    });
  });

  describe("create", () => {
    const appointment = {
      id: "appointment-1",
      price: "150.00",
    } as Appointment;

    const pixResponse: CreatePixResponse = {
      id: "gateway-1",
      amount: 150,
      currency: "BRL",
      reference: "PB-AGENDA-123",
      type: "pix",
      status: "pending",
      environment: "staging",
      simulated: true,
      created_at: "2026-12-30T10:00:00.000Z",
      pix_code: "pix-code-123",
    };

    const payment = {
      id: "payment-1",
      appointment,
      amount: "150.00",
      gatewayPaymentId: "gateway-1",
      reference: "PB-AGENDA-123",
      pixCode: "pix-code-123",
      status: PaymentStatus.PENDING,
      simulated: true,
    } as Payment;

    it("should create a Pix payment for a valid appointment", async () => {
      getRepositorySpy.mockReturnValueOnce(mockAppointmentRepository as never);
      mockAppointmentRepository.findOne.mockResolvedValue(appointment);
      mockPaymentRepository.findOne.mockResolvedValue(null);
      mockPaymentRepository.create.mockImplementation((fields) => ({
        ...fields,
        id: "payment-1",
      }) as Payment);
      mockPaymentRepository.save.mockImplementation(async (savedPayment) => savedPayment);
      mockAppointmentRepository.save.mockImplementation(async (savedAppointment) => savedAppointment);
      mockGateway.createPix.mockImplementation(async (request) => ({
        ...pixResponse,
        reference: request.reference,
      }));

      const result = await paymentService.create("appointment-1");

      expect(mockAppointmentRepository.findOne).toHaveBeenCalledWith({
        where: { id: "appointment-1" },
        lock: { mode: "pessimistic_write" },
      });

      expect(mockPaymentRepository.findOne).toHaveBeenCalledWith({
        where: { appointment: { id: "appointment-1" } },
        relations: { appointment: true },
      });

      expect(mockGateway.createPix).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 150,
          currency: "BRL",
          method: "pix",
          description: "Pagamento do agendamento appointment-1",
        }),
      );

      const gatewayRequest = mockGateway.createPix.mock.calls[0]?.[0];

      expect(gatewayRequest?.reference).toMatch(/^PB-AGENDA-/);

      expect(mockPaymentRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          appointment,
          amount: appointment.price,
          gatewayPaymentId: null,
          pixCode: null,
          status: PaymentStatus.CREATING,
          gatewayStatus: null,
        }),
      );

      expect(result.payment.status).toBe(PaymentStatus.PENDING);
      expect(result.created).toBe(true);
      expect(mockPaymentRepository.save).toHaveBeenCalledTimes(2);
      expect(transactionSpy).toHaveBeenCalledTimes(2);
    });

    it("should throw an error when appointment does not exist", async () => {
      getRepositorySpy.mockReturnValueOnce(mockAppointmentRepository as never);
      mockAppointmentRepository.findOne.mockResolvedValue(null);

      await expect(paymentService.create("invalid-id")).rejects.toThrow(
        "Appointment not found",
      );

      expect(mockPaymentRepository.findOne).not.toHaveBeenCalled();
      expect(mockGateway.createPix).not.toHaveBeenCalled();
    });

    it("should throw an error when payment already exists", async () => {
      mockAppointmentRepository.findOne.mockResolvedValue(appointment);
      mockPaymentRepository.findOne.mockResolvedValue(payment);

      const result = await paymentService.create("appointment-1");

      expect(result).toEqual({ payment, created: false });
      expect(mockGateway.createPix).not.toHaveBeenCalled();
      expect(mockPaymentRepository.save).not.toHaveBeenCalled();
    });

    it("should persist unknown after a gateway communication error", async () => {
      const warnSpy = jest
        .spyOn(console, "warn")
        .mockImplementation(() => {});
      getRepositorySpy.mockReturnValueOnce(mockAppointmentRepository as never);
      mockAppointmentRepository.findOne.mockResolvedValue(appointment);
      mockPaymentRepository.findOne.mockResolvedValue(null);
      mockGateway.createPix.mockRejectedValue(
        new Error("Gateway failure with private-reference and pix-secret"),
      );
      mockPaymentRepository.create.mockImplementation((fields) => ({
        ...fields,
        id: "payment-1",
      }) as Payment);
      mockPaymentRepository.save.mockImplementation(async (savedPayment) => savedPayment);

      const result = await paymentService.create("appointment-1");

      expect(result.payment.status).toBe(PaymentStatus.UNKNOWN);
      expect(result.payment.gatewayPaymentId).toBeNull();
      expect(result.payment.gatewayStatus).toBeNull();
      expect(mockPaymentRepository.save).toHaveBeenCalledTimes(2);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0]?.[1]).toEqual(
        expect.objectContaining({ paymentId: "payment-1", errorType: "Error" }),
      );
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain(
        "private-reference",
      );
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain("pix-secret");
    });

    it("does not classify unexpected database errors as duplicate payments", async () => {
      getRepositorySpy.mockReturnValueOnce(mockAppointmentRepository as never);
      mockAppointmentRepository.findOne.mockResolvedValue(appointment);
      mockPaymentRepository.findOne.mockResolvedValue(null);
      mockPaymentRepository.create.mockReturnValue(payment);
      mockPaymentRepository.save.mockRejectedValue(new Error("Database save error"));

      await expect(paymentService.create("appointment-1")).rejects.toThrow(
        "Database save error",
      );

      expect(mockGateway.createPix).not.toHaveBeenCalled();
    });

    it("does not treat another PostgreSQL unique constraint as the appointment conflict", async () => {
      getRepositorySpy.mockReturnValueOnce(mockAppointmentRepository as never);
      mockAppointmentRepository.findOne.mockResolvedValue(appointment);
      mockPaymentRepository.findOne.mockResolvedValue(null);
      mockPaymentRepository.create.mockReturnValue(payment);
      const databaseError = new QueryFailedError(
        "INSERT INTO payments",
        [],
        { code: "23505", constraint: "UQ_payment_reference" },
      );
      mockPaymentRepository.save.mockRejectedValue(databaseError);

      await expect(paymentService.create("appointment-1")).rejects.toBe(
        databaseError,
      );

      expect(mockGateway.createPix).not.toHaveBeenCalled();
    });
  });
});
