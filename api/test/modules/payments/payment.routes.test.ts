import { afterEach, describe, expect, it, jest } from "@jest/globals";
import request from "supertest";
import { app } from "../../../src/app.js";
import { PaymentService } from "../../../src/modules/payments/services/payment.service.js";

describe("Payment Routes", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("POST /payments", () => {
    const appointmentId = "550e8400-e29b-41d4-a716-446655440000";

    it("should create a payment and return 201", async () => {
      const payment = {
        id: "950e8400-e29b-41d4-a716-446655440000",
        amount: "230.00",
        status: "pending",
        pixCode: "pix-copy-paste",
        simulated: false,
        gatewayPaymentId: "gateway-private-id",
        reference: "private-reference",
        gatewayStatus: "pending",
        appointment: { id: "appointment-private" },
      };

      jest
        .spyOn(PaymentService.prototype, "create")
        .mockResolvedValue({ payment: payment as never, created: true });

      const response = await request(app)
        .post("/payments")
        .send({ appointmentId });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: payment.id,
        amount: payment.amount,
        pixCode: payment.pixCode,
        status: payment.status,
        simulated: payment.simulated,
      });
    });

    it("should return 400 when appointmentId is invalid", async () => {
      const response = await request(app)
        .post("/payments")
        .send({ appointmentId: "invalid-uuid" });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Invalid payment data");
    });

    it("should return 404 when appointment does not exist", async () => {
      jest
        .spyOn(PaymentService.prototype, "create")
        .mockRejectedValue(new Error("Appointment not found"));

      const response = await request(app)
        .post("/payments")
        .send({ appointmentId });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Appointment not found");
    });

    it("should return 409 when appointment is cancelled or completed", async () => {
      jest
        .spyOn(PaymentService.prototype, "create")
        .mockRejectedValue(
          new Error("Appointment is not available for payment"),
        );

      const response = await request(app)
        .post("/payments")
        .send({ appointmentId });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "Appointment is not available for payment",
      );
    });

    it("should return an existing payment with 200", async () => {
      const payment = {
        id: "payment-existing",
        amount: "230.00",
        status: "unknown",
      };

      jest
        .spyOn(PaymentService.prototype, "create")
        .mockResolvedValue({ payment: payment as never, created: false });

      const response = await request(app)
        .post("/payments")
        .send({ appointmentId });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(payment);
    });

    it("should return 500 when an unexpected error occurs", async () => {
      jest
        .spyOn(PaymentService.prototype, "create")
        .mockRejectedValue(new Error("Unexpected error"));

      jest.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .post("/payments")
        .send({ appointmentId });

      expect(response.status).toBe(500);
      expect(response.body.message).toBe("Internal server error");
    });
  });

  describe("GET /payments/:id", () => {
    it("should return a payment when it exists", async () => {
      const payment = {
        id: "950e8400-e29b-41d4-a716-446655440000",
        amount: "230.00",
        status: "pending",
        pixCode: "private-pix-code",
        simulated: false,
        gatewayPaymentId: "gateway-private-id",
        reference: "private-reference",
        gatewayStatus: "pending",
        appointment: { id: "appointment-private" },
      };

      jest
        .spyOn(PaymentService.prototype, "findById")
        .mockResolvedValue(payment as never);

      const response = await request(app).get(
        "/payments/950e8400-e29b-41d4-a716-446655440000",
      );

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ id: payment.id, status: payment.status });
    });

    it("should return 404 when payment does not exist", async () => {
      jest.spyOn(PaymentService.prototype, "findById").mockResolvedValue(null);

      const response = await request(app).get(
        "/payments/950e8400-e29b-41d4-a716-446655440000",
      );

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Payment not found");
    });

    it("should return 500 when an unexpected error occurs", async () => {
      jest
        .spyOn(PaymentService.prototype, "findById")
        .mockRejectedValue(new Error("Unexpected error"));

      jest.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app).get(
        "/payments/950e8400-e29b-41d4-a716-446655440000",
      );

      expect(response.status).toBe(500);
      expect(response.body.message).toBe("Internal server error");
    });
  });

  describe("POST /payments/:id/status", () => {
    it("should synchronize payment status and return 200", async () => {
      const payment = {
        id: "950e8400-e29b-41d4-a716-446655440000",
        amount: "230.00",
        status: "approved",
        pixCode: "pix-copy-paste",
        simulated: false,
        gatewayPaymentId: "gateway-private-id",
        reference: "private-reference",
        gatewayStatus: "approved",
        appointment: { id: "appointment-private" },
      };

      jest
        .spyOn(PaymentService.prototype, "syncStatus")
        .mockResolvedValue(payment as never);

      const response = await request(app).post(
        "/payments/950e8400-e29b-41d4-a716-446655440000/status",
      );

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: payment.id,
        amount: payment.amount,
        pixCode: payment.pixCode,
        status: payment.status,
        simulated: payment.simulated,
      });
    });

    it("should return 404 when payment does not exist", async () => {
      jest
        .spyOn(PaymentService.prototype, "syncStatus")
        .mockResolvedValue(null);

      const response = await request(app).post(
        "/payments/950e8400-e29b-41d4-a716-446655440000/status",
      );

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Payment not found");
    });

    it("should return 502 when gateway synchronization fails", async () => {
      jest
        .spyOn(PaymentService.prototype, "syncStatus")
        .mockRejectedValue(new Error("Gateway unavailable"));

      jest.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app).post(
        "/payments/950e8400-e29b-41d4-a716-446655440000/status",
      );

      expect(response.status).toBe(502);
      expect(response.body.message).toBe(
        "Failed to synchronize payment status with gateway",
      );
    });
  });
});
