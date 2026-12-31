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

interface PixResponseBase {
  id: string;
  type: "pix";
  status: PixStatus;
  environment: string;
  simulated: boolean;
  created_at: string;
  pix_code?: string;
}

export interface CreatePixResponse extends PixResponseBase {
  amount: number;
  currency: string;
  reference: string;
}

export interface GetPixResponse extends PixResponseBase {
  amount?: number;
  currency?: string;
  reference?: string;
}

export const InvalidPixResponseCode = {
  INVALID_RESPONSE_FORMAT: "invalid_response_format",
  GATEWAY_PAYMENT_ID_MISMATCH: "gateway_payment_id_mismatch",
  GATEWAY_REFERENCE_MISMATCH: "gateway_reference_mismatch",
  GATEWAY_AMOUNT_MISMATCH: "gateway_amount_mismatch",
  GATEWAY_CURRENCY_MISMATCH: "gateway_currency_mismatch",
} as const;

export type InvalidPixResponseCode =
  (typeof InvalidPixResponseCode)[keyof typeof InvalidPixResponseCode];

export interface PixResponseFormatDiagnostics {
  responseType: string;
  missingFields: string[];
  invalidFields: Array<{
    field: string;
    issue: "wrong_type" | "empty" | "invalid_format" | "unsupported_value";
    expectedType?: string;
    actualType?: string;
  }>;
}

export class InvalidPixResponseError extends Error {
  constructor(
    message = "Invalid Pix response from Juntos Se Faz",
    readonly code: InvalidPixResponseCode =
      InvalidPixResponseCode.INVALID_RESPONSE_FORMAT,
    readonly formatDiagnostics?: PixResponseFormatDiagnostics,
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

function getValueType(value: unknown): string {
  if (value === null) {
    return "null";
  }

  if (Array.isArray(value)) {
    return "array";
  }

  return typeof value;
}

const createPixRequiredFields = [
  "id",
  "amount",
  "currency",
  "reference",
  "type",
  "status",
  "environment",
  "simulated",
  "created_at",
];

const getPixRequiredFields = [
  "id",
  "type",
  "status",
  "environment",
  "simulated",
  "created_at",
];

function getPixResponseFormatDiagnostics(
  value: unknown,
  requiredFields: string[],
): PixResponseFormatDiagnostics {
  if (!isRecord(value)) {
    return {
      responseType: getValueType(value),
      missingFields: requiredFields,
      invalidFields: [],
    };
  }

  const hasField = (field: string) =>
    Object.prototype.hasOwnProperty.call(value, field);
  const missingFields = requiredFields.filter((field) => !hasField(field));
  const invalidFields: PixResponseFormatDiagnostics["invalidFields"] = [];

  const addTypeIssue = (field: string, expectedType: string) => {
    if (!hasField(field) || typeof value[field] === expectedType) {
      return;
    }

    invalidFields.push({
      field,
      issue: "wrong_type",
      expectedType,
      actualType: getValueType(value[field]),
    });
  };

  for (const field of ["id", "currency", "reference", "environment"]) {
    addTypeIssue(field, "string");
    if (typeof value[field] === "string" && value[field].length === 0) {
      invalidFields.push({ field, issue: "empty" });
    }
  }

  addTypeIssue("amount", "number");
  if (typeof value.amount === "number" && !Number.isFinite(value.amount)) {
    invalidFields.push({ field: "amount", issue: "invalid_format" });
  }

  addTypeIssue("type", "string");
  if (typeof value.type === "string" && value.type !== "pix") {
    invalidFields.push({ field: "type", issue: "unsupported_value" });
  }

  addTypeIssue("status", "string");
  if (
    typeof value.status === "string" &&
    !gatewayPaymentStatuses.some((status) => status === value.status)
  ) {
    invalidFields.push({ field: "status", issue: "unsupported_value" });
  }

  addTypeIssue("simulated", "boolean");

  addTypeIssue("created_at", "string");
  if (
    typeof value.created_at === "string" &&
    Number.isNaN(Date.parse(value.created_at))
  ) {
    invalidFields.push({ field: "created_at", issue: "invalid_format" });
  }

  if (value.pix_code !== undefined && typeof value.pix_code !== "string") {
    invalidFields.push({
      field: "pix_code",
      issue: "wrong_type",
      expectedType: "string",
      actualType: getValueType(value.pix_code),
    });
  }

  return { responseType: "object", missingFields, invalidFields };
}

export function parseCreatePixResponse(value: unknown): CreatePixResponse {
  if (!isRecord(value)) {
    throw new InvalidPixResponseError(
      undefined,
      undefined,
      getPixResponseFormatDiagnostics(value, createPixRequiredFields),
    );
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
    throw new InvalidPixResponseError(
      undefined,
      undefined,
      getPixResponseFormatDiagnostics(value, createPixRequiredFields),
    );
  }

  const result: CreatePixResponse = {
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

export function parseGetPixResponse(value: unknown): GetPixResponse {
  const formatDiagnostics = getPixResponseFormatDiagnostics(
    value,
    getPixRequiredFields,
  );

  if (
    formatDiagnostics.missingFields.length > 0 ||
    formatDiagnostics.invalidFields.length > 0
  ) {
    throw new InvalidPixResponseError(
      undefined,
      undefined,
      formatDiagnostics,
    );
  }

  if (!isRecord(value)) {
    throw new InvalidPixResponseError(
      undefined,
      undefined,
      formatDiagnostics,
    );
  }

  const status = gatewayPaymentStatuses.find(
    (candidate) => candidate === value.status,
  );

  if (
    typeof value.id !== "string" ||
    typeof value.type !== "string" ||
    value.type !== "pix" ||
    !status ||
    typeof value.environment !== "string" ||
    typeof value.simulated !== "boolean" ||
    typeof value.created_at !== "string"
  ) {
    throw new InvalidPixResponseError(
      undefined,
      undefined,
      formatDiagnostics,
    );
  }

  const result: GetPixResponse = {
    id: value.id,
    type: "pix",
    status,
    environment: value.environment,
    simulated: value.simulated,
    created_at: value.created_at,
  };

  if (typeof value.pix_code === "string") {
    result.pix_code = value.pix_code;
  }
  if (typeof value.amount === "number") {
    result.amount = value.amount;
  }
  if (typeof value.currency === "string") {
    result.currency = value.currency;
  }
  if (typeof value.reference === "string") {
    result.reference = value.reference;
  }

  return result;
}
