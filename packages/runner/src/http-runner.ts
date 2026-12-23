import {
  stepSchema,
  type QuoteStep,
  type Result,
  type Observed,
} from "../../contracts/src/index.js";

import { targets } from "./targets.js";
const MAX_BYTES = 16_384;

export async function requestQuote(
  targetId: string,
  rawStep: Pick<QuoteStep, "method" | "path" | "body">,
  timeoutMs = 3000,
): Promise<{ observed: Observed; error: string | null }> {
  const step = stepSchema.omit({ expected: true }).parse(rawStep);
  const origin = targets.get(targetId);
  if (!origin) throw new Error("Unapproved target");
  const observed: Observed = {};
  const signal = AbortSignal.timeout(Math.min(timeoutMs, 3000));
  const result = (error: string | null = null) => ({ observed, error });
  try {
    const response = await fetch(new URL(step.path, origin), {
      method: step.method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(step.body),
      redirect: "manual",
      signal,
    });
    observed.status = response.status;
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      return result("Redirect blocked");
    }
    const reader = response.body?.getReader();
    let size = 0;
    const chunks: Uint8Array[] = [];
    if (reader) {
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > MAX_BYTES) {
            await reader.cancel();
            return result("Response exceeded byte limit");
          }
          chunks.push(chunk.value);
        }
      } finally {
        reader.releaseLock();
      }
    }
    try {
      const data: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (
        data &&
        typeof data === "object" &&
        "totalCents" in data &&
        typeof data.totalCents === "number" &&
        Number.isSafeInteger(data.totalCents)
      ) {
        observed.totalCents = data.totalCents;
      }
    } catch {
      // A response without the expected JSON field fails the assertion.
    }
    return result();
  } catch {
    return result(signal.aborted ? "Request timed out" : "HTTP request failed");
  }
}

export async function executeQuote(
  targetId: string,
  rawStep: QuoteStep,
  timeoutMs = 3000,
): Promise<Result & { outcome: "passed" | "failed" | "error" }> {
  const { expected, ...request } = stepSchema.parse(rawStep);
  const start = Date.now();
  const { observed, error } = await requestQuote(targetId, request, timeoutMs);
  return {
    position: 0,
    expected,
    observed,
    error,
    durationMs: Date.now() - start,
    outcome: error
      ? "error"
      : observed.status === expected.status &&
          observed.totalCents === expected.totalCents
        ? "passed"
        : "failed",
  };
}
