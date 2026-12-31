import { afterEach, describe, expect, it, jest } from "@jest/globals";
import request from "supertest";
import { app } from "../src/app.js";
import { ServiceService } from "../src/modules/services/services/service.service.js";
import { CustomerService } from "../src/modules/customers/services/customer.service.js";
import { AppointmentService } from "../src/modules/appointments/services/appointment.service.js";

describe("API response DTOs", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns only frontend service fields from GET /services", async () => {
    jest.spyOn(ServiceService.prototype, "findAll").mockResolvedValue([
      {
        id: "650e8400-e29b-41d4-a716-446655440000",
        name: "Higienização de sofá",
        description: "Descrição pública",
        price: "150.00",
        durationMinutes: 120,
        active: true,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      } as never,
    ]);

    jest.spyOn(ServiceService.prototype, "findById").mockResolvedValue({
      id: "650e8400-e29b-41d4-a716-446655440000",
      name: "Higienização de sofá",
      description: "Descrição pública",
      price: "150.00",
      durationMinutes: 120,
      active: true,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
    } as never);
    jest.spyOn(ServiceService.prototype, "create").mockResolvedValue({
      id: "650e8400-e29b-41d4-a716-446655440000",
      name: "Higienização de sofá",
      description: "Descrição pública",
      price: "150.00",
      durationMinutes: 120,
      active: true,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
    } as never);

    const response = await request(app).get("/services");
    const detailResponse = await request(app).get(
      "/services/650e8400-e29b-41d4-a716-446655440000",
    );
    const createResponse = await request(app).post("/services").send({
      name: "Higienização de sofá",
      description: "Descrição pública",
      price: 150,
      durationMinutes: 120,
    });

    expect(response.status).toBe(200);
    const expected = {
      id: "650e8400-e29b-41d4-a716-446655440000",
      name: "Higienização de sofá",
      description: "Descrição pública",
      price: "150.00",
      durationMinutes: 120,
    };
    expect(response.body).toEqual([expected]);
    expect(detailResponse.status).toBe(200);
    expect(detailResponse.body).toEqual(expected);
    expect(createResponse.status).toBe(201);
    expect(createResponse.body).toEqual(expected);
  });

  it("returns only id, name, and email after POST /customers", async () => {
    jest.spyOn(CustomerService.prototype, "create").mockResolvedValue({
      id: "750e8400-e29b-41d4-a716-446655440000",
      name: "Cliente Teste",
      email: "cliente@example.com",
      phone: "48999999999",
      street: "Rua privada",
      number: "10",
      complement: null,
      neighborhood: "Centro",
      city: "Florianópolis",
      state: "SC",
      zipCode: "88000000",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
    } as never);

    const response = await request(app).post("/customers").send({
      name: "Cliente Teste",
      email: "cliente@example.com",
      phone: "48999999999",
      street: "Rua privada",
      number: "10",
      neighborhood: "Centro",
      city: "Florianópolis",
      state: "SC",
      zipCode: "88000000",
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: "750e8400-e29b-41d4-a716-446655440000",
      name: "Cliente Teste",
      email: "cliente@example.com",
    });
  });

  it("returns only customer IDs from customer lookup endpoints", async () => {
    jest.spyOn(CustomerService.prototype, "findAll").mockResolvedValue([
      {
        id: "750e8400-e29b-41d4-a716-446655440000",
        name: "Cliente Teste",
        email: "cliente@example.com",
        phone: "48999999999",
        street: "Rua privada",
      } as never,
    ]);
    jest.spyOn(CustomerService.prototype, "findById").mockResolvedValue({
      id: "750e8400-e29b-41d4-a716-446655440000",
      name: "Cliente Teste",
      email: "cliente@example.com",
      phone: "48999999999",
      street: "Rua privada",
    } as never);

    const listResponse = await request(app).get("/customers");
    const detailResponse = await request(app).get(
      "/customers/750e8400-e29b-41d4-a716-446655440000",
    );

    expect(listResponse.status).toBe(200);
    expect(listResponse.body).toEqual([
      { id: "750e8400-e29b-41d4-a716-446655440000" },
    ]);
    expect(detailResponse.status).toBe(200);
    expect(detailResponse.body).toEqual({
      id: "750e8400-e29b-41d4-a716-446655440000",
    });
  });

  it("limits appointment lookups and preserves only frontend fields on creation", async () => {
    const appointment = {
      id: "850e8400-e29b-41d4-a716-446655440000",
      scheduledAt: new Date("2027-01-10T14:00:00.000Z"),
      price: "150.00",
      status: "pending",
      createdAt: new Date("2026-12-31T00:00:00.000Z"),
      updatedAt: new Date("2026-12-31T00:00:00.000Z"),
      customer: {
        id: "750e8400-e29b-41d4-a716-446655440000",
        name: "Cliente Teste",
        email: "cliente@example.com",
        phone: "48999999999",
      },
      service: {
        id: "650e8400-e29b-41d4-a716-446655440000",
        name: "Serviço interno",
      },
    } as never;
    jest
      .spyOn(AppointmentService.prototype, "findAll")
      .mockResolvedValue([appointment]);
    jest
      .spyOn(AppointmentService.prototype, "findById")
      .mockResolvedValue(appointment);
    jest
      .spyOn(AppointmentService.prototype, "create")
      .mockResolvedValue(appointment);

    const listResponse = await request(app).get("/appointments");
    const detailResponse = await request(app).get(
      "/appointments/850e8400-e29b-41d4-a716-446655440000",
    );
    const createResponse = await request(app).post("/appointments").send({
      customerId: "550e8400-e29b-41d4-a716-446655440000",
      serviceId: "650e8400-e29b-41d4-a716-446655440000",
      scheduledAt: "2027-01-10T11:00:00-03:00",
    });

    const expectedLookup = { id: "850e8400-e29b-41d4-a716-446655440000" };
    const expectedCreated = {
      id: "850e8400-e29b-41d4-a716-446655440000",
      scheduledAt: "2027-01-10T14:00:00.000Z",
      status: "pending",
    };
    expect(listResponse.status).toBe(200);
    expect(listResponse.body).toEqual([expectedLookup]);
    expect(detailResponse.status).toBe(200);
    expect(detailResponse.body).toEqual(expectedLookup);
    expect(createResponse.status).toBe(201);
    expect(createResponse.body).toEqual(expectedCreated);
  });
});
