export interface SafeErrorSummary {
  errorType: string;
  errorCode?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getSafeErrorCode(error: unknown): string | undefined {
  if (!isRecord(error)) {
    return undefined;
  }

  const driverError = isRecord(error.driverError) ? error.driverError : null;
  const code = error.code ?? driverError?.code;

  return typeof code === "string" && /^[A-Za-z0-9_]{1,32}$/.test(code)
    ? code
    : undefined;
}

export function summarizeError(error: unknown): SafeErrorSummary {
  const candidateType = error instanceof Error ? error.name : typeof error;
  const errorType = /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(candidateType)
    ? candidateType
    : "UnknownError";
  const errorCode = getSafeErrorCode(error);

  return errorCode ? { errorType, errorCode } : { errorType };
}
