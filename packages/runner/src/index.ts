import {
  ids,
  stepSchema,
  type QuoteStep,
  type Result,
  type Observed,
} from "../../contracts/src/index.js";

function fixtureOrigin(port: string): string {
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error("Invalid fixture port");
  }
  return `http://127.0.0.1:${port}`;
}

export const targets: ReadonlyMap<string, string> = new Map([
  [ids.a, "http://127.0.0.1:4101"],
  [ids.b, fixtureOrigin(process.env.FIXTURE_B_PORT ?? "4102")],
]);
const MAX_BYTES = 16_384;

export async function executeQuote(
  targetId: string,
  rawStep: QuoteStep,
  timeoutMs = 3000,
): Promise<Result> {
  const step = stepSchema.parse(rawStep);
  const origin = targets.get(targetId);
  if (!origin) throw new Error("Unapproved target");
  const observed: Observed = {};
  const signal = AbortSignal.timeout(Math.min(timeoutMs, 3000));
  const result = (
    outcome: Result["outcome"],
    error: string | null = null,
  ): Result => ({
    position: 0,
    outcome,
    expected: step.expected,
    observed,
    error,
  });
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
      return result("error", "Redirect blocked");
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
            return result("error", "Response exceeded byte limit");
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
    return result(
      observed.status === step.expected.status &&
        observed.totalCents === step.expected.totalCents
        ? "passed"
        : "failed",
    );
  } catch {
    return result(
      "error",
      signal.aborted ? "Request timed out" : "HTTP request failed",
    );
  }
}
