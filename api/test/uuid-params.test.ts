import { afterEach, describe, expect, it, jest } from "@jest/globals";
import request from "supertest";
import { app } from "../src/app.js";
import { AppointmentService } from "../src/modules/appointments/services/appointment.service.js";
import { CustomerService } from "../src/modules/customers/services/customer.service.js";
import { PaymentService } from "../src/modules/payments/services/payment.service.js";
import { ServiceService } from "../src/modules/services/services/service.service.js";

const validId = "550e8400-e29b-41d4-a716-446655440000";

describe("UUID route parameter validation", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("rejects invalid IDs on all five protected routes before controller calls", async () => {
    const serviceFindById = jest
      .spyOn(ServiceService.prototype, "findById")
      .mockResolvedValue(null);
    const customerFindById = jest
      .spyOn(CustomerService.prototype, "findById")
      .mockResolvedValue(null);
    const appointmentFindById = jest
      .spyOn(AppointmentService.prototype, "findById")
      .mockResolvedValue(null);
    const paymentFindById = jest
      .spyOn(PaymentService.prototype, "findById")
      .mockResolvedValue(null);
    const paymentSyncStatus = jest
      .spyOn(PaymentService.prototype, "syncStatus")
      .mockResolvedValue(null);

    const responses = await Promise.all([
      request(app).get("/services/not-a-uuid"),
      request(app).get("/customers/not-a-uuid"),
      request(app).get("/appointments/not-a-uuid"),
      request(app).post("/payments/not-a-uuid/status"),
      request(app).get("/payments/not-a-uuid"),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([
      400, 400, 400, 400, 400,
    ]);
    expect(responses.map(({ body }) => body.message)).toEqual([
      "Invalid service ID",
      "Invalid customer ID",
      "Invalid appointment ID",
      "Invalid payment ID",
      "Invalid payment ID",
    ]);
    expect(serviceFindById).not.toHaveBeenCalled();
    expect(customerFindById).not.toHaveBeenCalled();
    expect(appointmentFindById).not.toHaveBeenCalled();
    expect(paymentFindById).not.toHaveBeenCalled();
    expect(paymentSyncStatus).not.toHaveBeenCalled();
  });

  it("passes valid IDs to all five controllers and preserves 404 responses", async () => {
    const serviceFindById = jest
      .spyOn(ServiceService.prototype, "findById")
      .mockResolvedValue(null);
    const customerFindById = jest
      .spyOn(CustomerService.prototype, "findById")
      .mockResolvedValue(null);
    const appointmentFindById = jest
      .spyOn(AppointmentService.prototype, "findById")
      .mockResolvedValue(null);
    const paymentFindById = jest
      .spyOn(PaymentService.prototype, "findById")
      .mockResolvedValue(null);
    const paymentSyncStatus = jest
      .spyOn(PaymentService.prototype, "syncStatus")
      .mockResolvedValue(null);

    const responses = await Promise.all([
      request(app).get(`/services/${validId}`),
      request(app).get(`/customers/${validId}`),
      request(app).get(`/appointments/${validId}`),
      request(app).post(`/payments/${validId}/status`),
      request(app).get(`/payments/${validId}`),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([
      404, 404, 404, 404, 404,
    ]);
    expect(serviceFindById).toHaveBeenCalledWith(validId);
    expect(customerFindById).toHaveBeenCalledWith(validId);
    expect(appointmentFindById).toHaveBeenCalledWith(validId);
    expect(paymentFindById).toHaveBeenCalledWith(validId);
    expect(paymentSyncStatus).toHaveBeenCalledWith(validId);
  });
});
