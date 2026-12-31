import type { CreateCustomerInput, Customer } from "../types/customer";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCustomer(value: unknown): value is Customer {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.email === "string"
  );
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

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

  const result = await readJson(response);

  if (!response.ok) {
    if (
      isRecord(result) &&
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

  if (!isCustomer(result)) {
    throw new Error("A API retornou um cliente inválido.");
  }

  return result;
}
