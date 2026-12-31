import type { Payment, PaymentLookup, PaymentStatus } from "../types/payment";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

const paymentStatuses: PaymentStatus[] = [
  "creating",
  "unknown",
  "pending",
  "approved",
  "declined",
  "cancelled",
  "failed",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPaymentStatus(value: unknown): value is PaymentStatus {
  return (
    typeof value === "string" &&
    paymentStatuses.some((status) => status === value)
  );
}

function isPayment(value: unknown): value is Payment {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.amount === "string" &&
    (typeof value.pixCode === "string" || value.pixCode === null) &&
    isPaymentStatus(value.status) &&
    typeof value.simulated === "boolean"
  );
}

function isPaymentLookup(value: unknown): value is PaymentLookup {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isPaymentStatus(value.status)
  );
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

async function handleResponse(response: Response): Promise<Payment> {
  const result = await readJson(response);

  if (!response.ok) {
    const message =
      isRecord(result) && typeof result.message === "string"
        ? result.message
        : "Não foi possível processar o pagamento.";

    throw new Error(message);
  }

  if (!isPayment(result)) {
    throw new Error("A API retornou um pagamento inválido.");
  }

  return result;
}

async function handleLookupResponse(response: Response): Promise<PaymentLookup> {
  const result = await readJson(response);

  if (!response.ok) {
    const message =
      isRecord(result) && typeof result.message === "string"
        ? result.message
        : "Não foi possível consultar o pagamento.";

    throw new Error(message);
  }

  if (!isPaymentLookup(result)) {
    throw new Error("A API retornou um status de pagamento inválido.");
  }

  return result;
}

export async function createPayment(appointmentId: string): Promise<Payment> {
  const response = await fetch(`${API_URL}/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ appointmentId }),
  });

  return handleResponse(response);
}

export async function getPayment(id: string): Promise<PaymentLookup> {
  const response = await fetch(`${API_URL}/payments/${id}`);

  return handleLookupResponse(response);
}

export async function syncPaymentStatus(id: string): Promise<Payment> {
  const response = await fetch(`${API_URL}/payments/${id}/status`, {
    method: "POST",
  });

  return handleResponse(response);
}
