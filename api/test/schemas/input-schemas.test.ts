import { describe, expect, it } from "@jest/globals";
import { createCustomerSchema } from "../../src/modules/customers/schemas/customer.schema.js";
import { createServiceSchema } from "../../src/modules/services/schemas/service.schema.js";

describe("createServiceSchema", () => {
  const validService = {
    name: "Serviço válido",
    price: 150,
    durationMinutes: 120,
  };

  it("accepts the maximum price supported by decimal(10,2)", () => {
    expect(
      createServiceSchema.safeParse({
        ...validService,
        price: 99_999_999.99,
      }).success,
    ).toBe(true);
  });

  it("rejects a price above the maximum supported by decimal(10,2)", () => {
    expect(
      createServiceSchema.safeParse({
        ...validService,
        price: 100_000_000,
      }).success,
    ).toBe(false);
  });

  it("accepts the maximum supported by PostgreSQL integer", () => {
    expect(
      createServiceSchema.safeParse({
        ...validService,
        durationMinutes: 2_147_483_647,
      }).success,
    ).toBe(true);
  });

  it("rejects a duration above the maximum supported by PostgreSQL integer", () => {
    expect(
      createServiceSchema.safeParse({
        ...validService,
        durationMinutes: 2_147_483_648,
      }).success,
    ).toBe(false);
  });
});

describe("createCustomerSchema", () => {
  const validCustomer = {
    name: "Cliente de Teste",
    email: "cliente@example.com",
    phone: "48999999999",
    street: "Rua de Teste",
    number: "123",
    neighborhood: "Centro",
    city: "Florianópolis",
    state: "SC",
    zipCode: "88000000",
  };

  it("trims the customer name before applying its existing length checks", () => {
    const result = createCustomerSchema.safeParse({
      ...validCustomer,
      name: "  Maria da Silva  ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Maria da Silva");
    }
  });

  it("rejects a name containing only whitespace", () => {
    expect(
      createCustomerSchema.safeParse({ ...validCustomer, name: "   " })
        .success,
    ).toBe(false);
  });

  it.each(["88000000", "88000-000"])("accepts CEP %s", (zipCode) => {
    expect(
      createCustomerSchema.safeParse({ ...validCustomer, zipCode }).success,
    ).toBe(true);
  });

  it.each([
    "88ABC000",
    "8800000",
    "880000000",
    "8800-0000",
    "880000-00",
    "88000--000",
  ])("rejects malformed CEP %s", (zipCode) => {
    expect(
      createCustomerSchema.safeParse({ ...validCustomer, zipCode }).success,
    ).toBe(false);
  });
});
