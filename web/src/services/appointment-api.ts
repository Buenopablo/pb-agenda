import type { Appointment, CreateAppointmentInput } from "../types/appointment";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function isAppointment(value: unknown): value is Appointment {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.scheduledAt === "string" &&
    Number.isFinite(Date.parse(value.scheduledAt)) &&
    (value.status === "pending" ||
      value.status === "confirmed" ||
      value.status === "cancelled" ||
      value.status === "completed")
  );
}

async function getErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  const result = await readJson(response);

  if (
    isRecord(result) &&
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

  const result = await readJson(response);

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

  const result = await readJson(response);

  if (!isAppointment(result)) {
    throw new Error("A API retornou um agendamento inválido.");
  }

  return result;
}
