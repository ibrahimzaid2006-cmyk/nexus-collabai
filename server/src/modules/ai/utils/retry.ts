import { logger } from "../../../config/logger";

export interface RetryOptions {
  maxRetries?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffFactor?: number;
  operationName?: string;
}

export function isRetryableError(err: any): boolean {
  if (!err) return false;

  const status = err.status || err.statusCode || err.response?.status;
  const message = String(err.message || "").toLowerCase();
  const code = String(err.code || "").toUpperCase();

  // Explicit non-retryable status codes
  if (status === 400 || status === 401 || status === 403 || status === 404 || status === 413) {
    return false;
  }

  // "Request too large" or "Limit 8000, Requested 15000" is a payload size error, not transient
  if (message.includes("request too large") || message.includes("reduce your message size")) {
    return false;
  }

  // Retryable HTTP status codes
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  // Common transient network errors
  if (
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    message.includes("socket hang up") ||
    message.includes("timeout") ||
    message.includes("network error")
  ) {
    return true;
  }

  return false;
}

/**
 * Executes an asynchronous operation with bounded exponential backoff and jitter.
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxRetries = 2,
    initialDelayMs = 400,
    maxDelayMs = 3000,
    backoffFactor = 2,
    operationName = "AI Request",
  } = options;

  let attempt = 0;
  let delay = initialDelayMs;

  while (true) {
    try {
      return await operation();
    } catch (err: any) {
      attempt++;
      if (attempt > maxRetries || !isRetryableError(err)) {
        throw err;
      }

      // Add full jitter (+/- 25%) to avoid thundering herd
      const jitter = delay * 0.25 * (Math.random() * 2 - 1);
      const actualDelay = Math.min(maxDelayMs, Math.max(100, Math.round(delay + jitter)));

      logger.warn(
        {
          operationName,
          attempt,
          maxRetries,
          actualDelay,
          err: err?.message,
        },
        `Transient error detected; retrying ${operationName} in ${actualDelay}ms`
      );

      await new Promise((resolve) => setTimeout(resolve, actualDelay));
      delay = Math.min(maxDelayMs, delay * backoffFactor);
    }
  }
}
