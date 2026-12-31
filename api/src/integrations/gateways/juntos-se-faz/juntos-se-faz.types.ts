import {
  gatewayPaymentStatuses,
  type GatewayPaymentStatus,
} from "../../../modules/payments/entities/payment.entity.js";

export type PixStatus = GatewayPaymentStatus;

export interface CreatePixRequest {
  amount: number;
  currency: "BRL";
  reference: string;
  method: "pix";
  description?: string;
}

export interface PixResponse {
  id: string;
  amount: number;
  currency: string;
  reference: string;
  type: "pix";
  status: PixStatus;
  environment: string;
  simulated: boolean;
  created_at: string;
  pix_code?: string;
}

export const InvalidPixResponseCode = {
  INVALID_RESPONSE_FORMAT: "invalid_response_format",
  GATEWAY_PAYMENT_ID_MISMATCH: "gateway_payment_id_mismatch",
  GATEWAY_REFERENCE_MISMATCH: "gateway_reference_mismatch",
} as const;

export type InvalidPixResponseCode =
  (typeof InvalidPixResponseCode)[keyof typeof InvalidPixResponseCode];

export class InvalidPixResponseError extends Error {
  constructor(
    message = "Invalid Pix response from Juntos Se Faz",
    readonly code: InvalidPixResponseCode =
      InvalidPixResponseCode.INVALID_RESPONSE_FORMAT,
  ) {
    super(message);
    this.name = "InvalidPixResponseError";
  }
}

export class GatewayRequestNotStartedError extends Error {
  constructor(message = "Juntos Se Faz request was not started") {
    super(message);
    this.name = "GatewayRequestNotStartedError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parsePixResponse(value: unknown): PixResponse {
  if (!isRecord(value)) {
    throw new InvalidPixResponseError();
  }

  const status = gatewayPaymentStatuses.find(
    (candidate) => candidate === value.status,
  );

  if (
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    typeof value.amount !== "number" ||
    !Number.isFinite(value.amount) ||
    typeof value.currency !== "string" ||
    value.currency.length === 0 ||
    typeof value.reference !== "string" ||
    value.reference.length === 0 ||
    value.type !== "pix" ||
    !status ||
    typeof value.environment !== "string" ||
    value.environment.length === 0 ||
    typeof value.simulated !== "boolean" ||
    typeof value.created_at !== "string" ||
    Number.isNaN(Date.parse(value.created_at)) ||
    (value.pix_code !== undefined && typeof value.pix_code !== "string")
  ) {
    throw new InvalidPixResponseError();
  }

  const result: PixResponse = {
    id: value.id,
    amount: value.amount,
    currency: value.currency,
    reference: value.reference,
    type: "pix",
    status,
    environment: value.environment,
    simulated: value.simulated,
    created_at: value.created_at,
  };

  if (typeof value.pix_code === "string") {
    result.pix_code = value.pix_code;
  }

  return result;
}
