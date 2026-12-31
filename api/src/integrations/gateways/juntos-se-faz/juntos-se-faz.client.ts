import {
  GatewayRequestNotStartedError,
  parseCreatePixResponse,
  parseGetPixResponse,
  type CreatePixResponse,
  type CreatePixRequest,
  type GetPixResponse,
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

  async getPix(id: string): Promise<GetPixResponse> {
    const { baseUrl, apiToken } = this.getConfig();

    const response = await fetch(`${baseUrl}/pix/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(
        `Juntos Se Faz request failed with HTTP ${response.status}`,
      );
    }

    const result: unknown = await response.json();
    return parseGetPixResponse(result);
  }

  async createPix(data: CreatePixRequest): Promise<CreatePixResponse> {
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
      throw new Error(
        `Juntos Se Faz request failed with HTTP ${response.status}`,
      );
    }

    const result: unknown = await response.json();
    return parseCreatePixResponse(result);
  }
}
