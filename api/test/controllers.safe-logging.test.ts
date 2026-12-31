import { afterEach, describe, expect, it, jest } from "@jest/globals";
import request from "supertest";
import { QueryFailedError } from "typeorm";
import { app } from "../src/app.js";
import { AppointmentService } from "../src/modules/appointments/services/appointment.service.js";
import { CustomerService } from "../src/modules/customers/services/customer.service.js";
import { PaymentService } from "../src/modules/payments/services/payment.service.js";
import { ServiceService } from "../src/modules/services/services/service.service.js";

const serviceId = "650e8400-e29b-41d4-a716-446655440000";
const customerId = "750e8400-e29b-41d4-a716-446655440000";
const appointmentId = "850e8400-e29b-41d4-a716-446655440000";
const paymentId = "950e8400-e29b-41d4-a716-446655440000";

function expectSafeLog(
  logSpy: jest.SpiedFunction<typeof console.error>,
  sensitiveValues: string[],
): void {
  expect(logSpy).toHaveBeenCalledTimes(1);
  const loggedValues = JSON.stringify(logSpy.mock.calls);

  for (const value of sensitiveValues) {
    expect(loggedValues).not.toContain(value);
  }
}

describe("Controller error logging", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns a generic service error and does not log the Error object", async () => {
    const error = new Error("SQL details with service-secret");
    const serviceSpy = jest
      .spyOn(ServiceService.prototype, "findById")
      .mockRejectedValue(error);
    const logSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(app).get(`/services/${serviceId}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: "Internal server error" });
    expect(serviceSpy).toHaveBeenCalledWith(serviceId);
    expect(logSpy.mock.calls[0]).not.toContain(error);
    expectSafeLog(logSpy, [error.message]);
  });

  it("keeps the customer conflict response and logs only safe driver metadata", async () => {
    const sql = "INSERT INTO customers (email) VALUES ($1)";
    const privateEmail = "private-customer@example.test";
    const driverError = Object.assign(new Error("duplicate customer detail"), {
      code: "23505",
      detail: `Key email=(${privateEmail}) already exists`,
    });
    const error = new QueryFailedError(sql, [privateEmail], driverError);
    jest.spyOn(CustomerService.prototype, "create").mockRejectedValue(error);
    const logSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(app).post("/customers").send({
      name: "Cliente Teste",
      email: "cliente@example.com",
      phone: "48999999999",
      street: "Rua Teste",
      number: "10",
      neighborhood: "Centro",
      city: "Florianópolis",
      state: "SC",
      zipCode: "88000000",
    });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ message: "Customer email already exists" });
    expect(logSpy.mock.calls[0]).not.toContain(error);
    expectSafeLog(logSpy, [sql, privateEmail, "duplicate customer detail"]);
    expect(JSON.stringify(logSpy.mock.calls)).toContain("23505");
  });

  it("returns a generic appointment error and logs no exception details", async () => {
    const error = new Error("SQL details with appointment-secret");
    const appointmentSpy = jest
      .spyOn(AppointmentService.prototype, "findById")
      .mockRejectedValue(error);
    const logSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(app).get(`/appointments/${appointmentId}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: "Internal server error" });
    expect(appointmentSpy).toHaveBeenCalledWith(appointmentId);
    expect(logSpy.mock.calls[0]).not.toContain(error);
    expectSafeLog(logSpy, [error.message]);
  });

  it("keeps the payment gateway response generic and logs no exception details", async () => {
    const error = new Error("Gateway body with payment-secret and pix-secret");
    const paymentSpy = jest
      .spyOn(PaymentService.prototype, "syncStatus")
      .mockRejectedValue(error);
    const logSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(app).post(`/payments/${paymentId}/status`);

    expect(response.status).toBe(502);
    expect(response.body).toEqual({
      message: "Failed to synchronize payment status with gateway",
    });
    expect(paymentSpy).toHaveBeenCalledWith(paymentId);
    expect(logSpy.mock.calls[0]).not.toContain(error);
    expectSafeLog(logSpy, [error.message, "payment-secret", "pix-secret"]);
  });
});
