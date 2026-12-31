import type { Service } from "../types/service";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isService(value: unknown): value is Service {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    typeof value.price === "string" &&
    typeof value.durationMinutes === "number"
  );
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

export async function getServices(): Promise<Service[]> {
  const response = await fetch(`${API_URL}/services`);

  if (!response.ok) {
    throw new Error("Não foi possível carregar os serviços.");
  }

  const result = await readJson(response);

  if (!Array.isArray(result) || !result.every(isService)) {
    throw new Error("A API retornou uma lista de serviços inválida.");
  }

  return result;
}
