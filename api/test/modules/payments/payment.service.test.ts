import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "@jest/globals";

import type { DeepPartial, FindOneOptions } from "typeorm";

import { AppDataSource } from "../../../src/database/data-source.js";
import { Appointment } from "../../../src/modules/appointments/entities/appointment.entity.js";
import {
  Payment,
  PaymentStatus,
} from "../../../src/modules/payments/entities/payment.entity.js";
import { PaymentService } from "../../../src/modules/payments/services/payment.service.js";
import { JuntosSeFazClient } from "../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.client.js";
import type { PixResponse } from "../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.types.js";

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
};

const mockGateway = {
  getPix: jest.fn<(id: string) => Promise<PixResponse>>(),
  createPix:
    jest.fn<
      (data: {
        amount: number;
        currency: "BRL";
        reference: string;
        method: "pix";
        description?: string;
      }) => Promise<PixResponse>
    >(),
};

describe("PaymentService", () => {
  let paymentService: PaymentService;
  let getRepositorySpy: ReturnType<typeof jest.spyOn>;

  beforeEach(() => {
    jest.clearAllMocks();

    getRepositorySpy = jest
      .spyOn(AppDataSource, "getRepository")
      .mockReturnValue(mockPaymentRepository as never);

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
      gatewayPaymentId: "gateway-1",
      status: PaymentStatus.PENDING,
      pixCode: "old-pix-code",
      simulated: true,
    } as Payment;

    const pixResponse: PixResponse = {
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

    const pixResponse: PixResponse = {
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

    function configureAppointmentRepository() {
      getRepositorySpy.mockReturnValueOnce(mockAppointmentRepository as never);
    }

    it("should create a Pix payment for a valid appointment", async () => {
      configureAppointmentRepository();

      mockAppointmentRepository.findOne.mockResolvedValue(appointment);
      mockPaymentRepository.findOne.mockResolvedValue(null);
      mockGateway.createPix.mockResolvedValue(pixResponse);
      mockPaymentRepository.create.mockReturnValue(payment);
      mockPaymentRepository.save.mockResolvedValue(payment);

      const result = await paymentService.create("appointment-1");

      expect(mockAppointmentRepository.findOne).toHaveBeenCalledWith({
        where: { id: "appointment-1" },
      });

      expect(mockPaymentRepository.findOne).toHaveBeenCalledWith({
        where: { appointment: { id: "appointment-1" } },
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

      expect(mockPaymentRepository.create).toHaveBeenCalledWith({
        appointment,
        amount: appointment.price,
        gatewayPaymentId: pixResponse.id,
        reference: pixResponse.reference,
        pixCode: pixResponse.pix_code,
        status: PaymentStatus.PENDING,
        simulated: pixResponse.simulated,
      });

      expect(result).toEqual(payment);
      expect(mockPaymentRepository.save).toHaveBeenCalledWith(payment);
    });

    it("should throw an error when appointment does not exist", async () => {
      configureAppointmentRepository();

      mockAppointmentRepository.findOne.mockResolvedValue(null);

      await expect(paymentService.create("invalid-id")).rejects.toThrow(
        "Appointment not found",
      );

      expect(mockPaymentRepository.findOne).not.toHaveBeenCalled();
      expect(mockGateway.createPix).not.toHaveBeenCalled();
    });

    it("should throw an error when payment already exists", async () => {
      configureAppointmentRepository();

      mockAppointmentRepository.findOne.mockResolvedValue(appointment);
      mockPaymentRepository.findOne.mockResolvedValue(payment);

      await expect(paymentService.create("appointment-1")).rejects.toThrow(
        "Payment already exists for this appointment",
      );

      expect(mockGateway.createPix).not.toHaveBeenCalled();
      expect(mockPaymentRepository.save).not.toHaveBeenCalled();
    });

    it("should propagate gateway errors", async () => {
      configureAppointmentRepository();

      mockAppointmentRepository.findOne.mockResolvedValue(appointment);
      mockPaymentRepository.findOne.mockResolvedValue(null);
      mockGateway.createPix.mockRejectedValue(new Error("Gateway unavailable"));

      await expect(paymentService.create("appointment-1")).rejects.toThrow(
        "Gateway unavailable",
      );

      expect(mockPaymentRepository.save).not.toHaveBeenCalled();
    });

    it("should propagate repository save errors", async () => {
      configureAppointmentRepository();

      mockAppointmentRepository.findOne.mockResolvedValue(appointment);
      mockPaymentRepository.findOne.mockResolvedValue(null);
      mockGateway.createPix.mockResolvedValue(pixResponse);
      mockPaymentRepository.create.mockReturnValue(payment);
      mockPaymentRepository.save.mockRejectedValue(
        new Error("Database save error"),
      );

      await expect(paymentService.create("appointment-1")).rejects.toThrow(
        "Database save error",
      );
    });
  });
});
