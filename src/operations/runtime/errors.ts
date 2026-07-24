import type { ErrorClass, OperationError } from "../types.js";

export function makeError(
  cls: ErrorClass,
  code: string,
  message: string,
  opts?: { retryable?: boolean; details?: Record<string, unknown> },
): OperationError {
  const retryable =
    opts?.retryable ?? (cls === "transient" || cls === "timeout");
  return {
    class: cls,
    code,
    message,
    retryable,
    details: opts?.details,
  };
}

export class OperationWorkflowError extends Error {
  readonly opError: OperationError;

  constructor(opError: OperationError) {
    super(opError.message);
    this.name = "OperationWorkflowError";
    this.opError = opError;
  }
}

export function isRetryable(error: OperationError): boolean {
  return error.retryable && error.class !== "policy_denied" && error.class !== "credential_expired";
}
