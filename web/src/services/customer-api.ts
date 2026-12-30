import type { CreateCustomerInput, Customer } from "../types/customer";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export async function createCustomer(
  data: CreateCustomerInput,
): Promise<Customer> {
  const response = await fetch(`${API_URL}/customers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const result: unknown = await response.json();

  if (!response.ok) {
    if (
      typeof result === "object" &&
      result !== null &&
      "message" in result &&
      typeof result.message === "string"
    ) {
      throw new Error(
        result.message === "Customer email already exists"
          ? "Este e-mail já está cadastrado."
          : result.message === "Invalid customer data"
            ? "Confira os dados informados."
            : "Não foi possível cadastrar seus dados.",
      );
    }

    throw new Error("Não foi possível cadastrar seus dados.");
  }

  return result as Customer;
}
