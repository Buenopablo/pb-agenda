import type { Payment } from "../types/payment";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

async function handleResponse(response: Response): Promise<Payment> {
  const result: unknown = await response.json();

  if (!response.ok) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "message" in result &&
      typeof result.message === "string"
        ? result.message
        : "Não foi possível processar o pagamento.";

    throw new Error(message);
  }

  return result as Payment;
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

export async function getPayment(id: string): Promise<Payment> {
  const response = await fetch(`${API_URL}/payments/${id}`);

  return handleResponse(response);
}

export async function syncPaymentStatus(id: string): Promise<Payment> {
  const response = await fetch(`${API_URL}/payments/${id}/status`, {
    method: "POST",
  });

  return handleResponse(response);
}
