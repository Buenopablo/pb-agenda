import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "@jest/globals";

import { JuntosSeFazClient } from "../../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.client.js";
import {
  GatewayRequestNotStartedError,
  InvalidPixResponseError,
  type PixResponse,
} from "../../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.types.js";

describe("JuntosSeFazClient", () => {
  let client: JuntosSeFazClient;
  let fetchSpy: ReturnType<typeof jest.spyOn>;

  const originalBaseUrl = process.env.JUNTOS_SE_FAZ_BASE_URL;
  const originalToken = process.env.JUNTOS_SE_FAZ_TOKEN;

  const pixResponse: PixResponse = {
    id: "gateway-123",
    amount: 150,
    currency: "BRL",
    reference: "PB-AGENDA-123",
    type: "pix",
    status: "pending",
    environment: "staging",
    simulated: true,
    created_at: "2026-12-30T10:00:00.000Z",
    pix_code: "00020126580014BR.GOV.BCB.PIX",
  };

  beforeEach(() => {
    process.env.JUNTOS_SE_FAZ_BASE_URL = "https://sandbox.example.com";
    process.env.JUNTOS_SE_FAZ_TOKEN = "test-token";

    client = new JuntosSeFazClient();

    fetchSpy = jest.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    jest.restoreAllMocks();

    if (originalBaseUrl === undefined) {
      delete process.env.JUNTOS_SE_FAZ_BASE_URL;
    } else {
      process.env.JUNTOS_SE_FAZ_BASE_URL = originalBaseUrl;
    }

    if (originalToken === undefined) {
      delete process.env.JUNTOS_SE_FAZ_TOKEN;
    } else {
      process.env.JUNTOS_SE_FAZ_TOKEN = originalToken;
    }
  });

  describe("getPix", () => {
    it("should retrieve a Pix payment successfully", async () => {
      fetchSpy.mockResolvedValue(
        new Response(JSON.stringify(pixResponse), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

      const result = await client.getPix("gateway-123");

      expect(result).toEqual(pixResponse);

      expect(fetchSpy).toHaveBeenCalledWith(
        "https://sandbox.example.com/pix/gateway-123",
        {
          method: "GET",
          headers: {
            Authorization: "Bearer test-token",
            "Content-Type": "application/json",
          },
        },
      );
    });

    it("should throw an error when credentials are missing", async () => {
      delete process.env.JUNTOS_SE_FAZ_TOKEN;

      await expect(client.getPix("gateway-123")).rejects.toBeInstanceOf(
        GatewayRequestNotStartedError,
      );

      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("should throw an error when the gateway returns a non-success status", async () => {
      const errorResponse = {
        message: "Sensitive gateway response detail",
        reference: "private-reference-value",
      };

      fetchSpy.mockResolvedValue(
        new Response(JSON.stringify(errorResponse), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
      );

      const thrownError = await client.getPix("invalid-id").catch((error) => error);

      expect(thrownError).toBeInstanceOf(Error);
      expect((thrownError as Error).message).toContain("HTTP 404");
      expect((thrownError as Error).message).not.toContain(
        "Sensitive gateway response detail",
      );
      expect((thrownError as Error).message).not.toContain(
        "private-reference-value",
      );
    });

    it("should propagate network errors", async () => {
      fetchSpy.mockRejectedValue(new Error("Network unavailable"));

      await expect(client.getPix("gateway-123")).rejects.toThrow(
        "Network unavailable",
      );
    });

    it("should reject a response with an unknown status at runtime", async () => {
      fetchSpy.mockResolvedValue(
        new Response(JSON.stringify({ ...pixResponse, status: "processing" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

      await expect(client.getPix("gateway-123")).rejects.toBeInstanceOf(
        InvalidPixResponseError,
      );
    });
  });

  describe("createPix", () => {
    const requestData = {
      amount: 150,
      currency: "BRL" as const,
      reference: "PB-AGENDA-123",
      method: "pix" as const,
      description: "Pagamento do agendamento appointment-123",
    };

    it("should create a Pix payment successfully", async () => {
      fetchSpy.mockResolvedValue(
        new Response(JSON.stringify(pixResponse), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
      );

      const result = await client.createPix(requestData);

      expect(result).toEqual(pixResponse);

      expect(fetchSpy).toHaveBeenCalledWith("https://sandbox.example.com/pix", {
        method: "POST",
        headers: {
          Authorization: "Bearer test-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestData),
      });
    });

    it("accepts a pending response without pix_code", async () => {
      const { pix_code: _pixCode, ...responseWithoutPixCode } = pixResponse;
      fetchSpy.mockResolvedValue(
        new Response(JSON.stringify(responseWithoutPixCode), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
      );

      const result = await client.createPix(requestData);

      expect(result.status).toBe("pending");
      expect(result.pix_code).toBeUndefined();
    });

    it("should throw an error when credentials are missing", async () => {
      delete process.env.JUNTOS_SE_FAZ_BASE_URL;

      await expect(client.createPix(requestData)).rejects.toBeInstanceOf(
        GatewayRequestNotStartedError,
      );

      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("should throw an error when the gateway returns a non-success status", async () => {
      const errorResponse = {
        message: "Sensitive gateway response detail",
        reference: "private-reference-value",
      };

      fetchSpy.mockResolvedValue(
        new Response(JSON.stringify(errorResponse), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }),
      );

      const thrownError = await client
        .createPix(requestData)
        .catch((error) => error);

      expect(thrownError).toBeInstanceOf(Error);
      expect((thrownError as Error).message).toContain("HTTP 400");
      expect((thrownError as Error).message).not.toContain(
        "Sensitive gateway response detail",
      );
      expect((thrownError as Error).message).not.toContain(
        "private-reference-value",
      );
    });

    it("should propagate network errors", async () => {
      fetchSpy.mockRejectedValue(new Error("Connection refused"));

      await expect(client.createPix(requestData)).rejects.toThrow(
        "Connection refused",
      );
    });

    it("should reject an incomplete response at runtime", async () => {
      fetchSpy.mockResolvedValue(
        new Response(JSON.stringify({ ...pixResponse, id: null }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
      );

      await expect(client.createPix(requestData)).rejects.toBeInstanceOf(
        InvalidPixResponseError,
      );
    });
  });
});
