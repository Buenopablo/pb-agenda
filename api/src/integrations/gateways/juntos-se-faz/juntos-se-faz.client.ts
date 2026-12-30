import type { CreatePixRequest, PixResponse } from "./juntos-se-faz.types.js";

export class JuntosSeFazClient {
  private getConfig() {
    const baseUrl = process.env.JUNTOS_SE_FAZ_BASE_URL;
    const apiToken = process.env.JUNTOS_SE_FAZ_TOKEN;

    if (!baseUrl || !apiToken) {
      throw new Error("Juntos Se Faz credentials not configured");
    }

    return { baseUrl, apiToken };
  }

  async getPix(id: string): Promise<PixResponse> {
    const { baseUrl, apiToken } = this.getConfig();

    const response = await fetch(`${baseUrl}/pix/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiToken}`,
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
    const { baseUrl, apiToken } = this.getConfig();

    const response = await fetch(`${baseUrl}/pix`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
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
