import { CreatePixRequest, PixResponse } from "./juntos-se-faz.types.js";

const BASE_URL = process.env.JUNTOS_SE_FAZ_BASE_URL;
const API_TOKEN = process.env.JUNTOS_SE_FAZ_TOKEN;

export class JuntosSeFazClient {
  async getPix(id: string): Promise<PixResponse> {
    if (!BASE_URL || !API_TOKEN) {
      throw new Error("Juntos Se Faz credentials not configured");
    }

    const response = await fetch(`${BASE_URL}/pix/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${API_TOKEN}`,
        "Content-Type": "application/json",
      },
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        `Juntos Se Faz API error: ${response.status} - ${JSON.stringify(result)}`,
      );
    }

    return result as PixResponse;
  }

  async createPix(data: CreatePixRequest): Promise<PixResponse> {
    if (!BASE_URL || !API_TOKEN) {
      throw new Error("Juntos Se Faz credentials not configured");
    }

    const response = await fetch(`${BASE_URL}/pix`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        `Juntos Se Faz API error: ${response.status} - ${JSON.stringify(result)}`,
      );
    }

    return result as PixResponse;
  }
}
