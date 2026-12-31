import {
  GatewayRequestNotStartedError,
  parsePixResponse,
  type CreatePixRequest,
  type PixResponse,
} from "./juntos-se-faz.types.js";

export class JuntosSeFazClient {
  private getConfig() {
    const baseUrl = process.env.JUNTOS_SE_FAZ_BASE_URL;
    const apiToken = process.env.JUNTOS_SE_FAZ_TOKEN;

    if (!baseUrl || !apiToken) {
      throw new GatewayRequestNotStartedError(
        "Juntos Se Faz credentials not configured",
      );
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

    if (!response.ok) {
      const result: unknown = await response.json().catch(() => null);
      throw new Error(
        `Juntos Se Faz API error: ${response.status} - ${JSON.stringify(result)}`,
      );
    }

    const result: unknown = await response.json();
    return parsePixResponse(result);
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

    if (!response.ok) {
      const result: unknown = await response.json().catch(() => null);
      throw new Error(
        `Juntos Se Faz API error: ${response.status} - ${JSON.stringify(result)}`,
      );
    }

    const result: unknown = await response.json();
    return parsePixResponse(result);
  }
}
