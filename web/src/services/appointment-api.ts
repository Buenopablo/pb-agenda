import type { Appointment, CreateAppointmentInput } from "../types/appointment";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

async function getErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const result: unknown = await response.json();

    if (
      typeof result === "object" &&
      result !== null &&
      "message" in result &&
      typeof result.message === "string"
    ) {
      if (result.message === "Appointment time unavailable") {
        return "Esse horário acabou de ficar indisponível. Escolha outro.";
      }

      if (result.message === "Service not found") {
        return "O serviço selecionado não está disponível.";
      }

      return fallback;
    }
  } catch {
    // Mantém a mensagem padrão quando a resposta não contém JSON.
  }

  return fallback;
}

export async function getAppointmentAvailability(
  date: string,
  serviceId: string,
): Promise<string[]> {
  const params = new URLSearchParams({ date, serviceId });

  const response = await fetch(
    `${API_URL}/appointments/availability?${params.toString()}`,
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(
        response,
        "Não foi possível consultar os horários disponíveis.",
      ),
    );
  }

  const result: unknown = await response.json();

  if (
    !Array.isArray(result) ||
    !result.every((slot) => typeof slot === "string")
  ) {
    throw new Error("A API retornou uma lista de horários inválida.");
  }

  return result;
}

export async function createAppointment(
  data: CreateAppointmentInput,
): Promise<Appointment> {
  const response = await fetch(`${API_URL}/appointments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(
        response,
        "Não foi possível confirmar o agendamento.",
      ),
    );
  }

  return (await response.json()) as Appointment;
}
