import type { Service } from "../types/service";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export async function getServices(): Promise<Service[]> {
  const response = await fetch(`${API_URL}/services`);

  if (!response.ok) {
    throw new Error("Não foi possível carregar os serviços.");
  }

  const services: Service[] = await response.json();

  return services;
}
