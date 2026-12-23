import {
  isLegacySuite,
  type SuiteDefinition,
  type Action,
  type Result,
  type Outcome,
  type Observed,
  type CaseResult,
} from "../../contracts/src/index.js";
import { executeQuote, requestQuote } from "./http-runner.js";
import { BrowserRunner } from "./browser-runner.js";
import { targets } from "./targets.js";

export interface Evidence {
  casePosition: number;
  screenshot: Buffer;
}
function expectedFor(step: Action): Observed {
  switch (step.action) {
    case "expectText":
      return { text: step.expected };
    case "expectStatus":
      return { status: step.expected };
    case "expectJsonEquals":
      return { totalCents: step.expected };
    default:
      return {};
  }
}

export async function executeSuite(
  targetId: string,
  definition: SuiteDefinition,
): Promise<{
  outcome: Outcome;
  results: Result[];
  evidence: Evidence[];
  cases: CaseResult[];
}> {
  if (isLegacySuite(definition)) {
    const result = await executeQuote(targetId, definition[0]);
    return {
      outcome: result.outcome,
      cases: [
        {
          position: 0,
          outcome: result.outcome,
          durationMs: result.durationMs ?? 0,
          error: result.error,
        },
      ],
      results: [result],
      evidence: [],
    };
  }
  const origin = targets.get(targetId);
  if (!origin) throw new Error("Unapproved target");
  const deadline = Date.now() + 60_000;
  const results: Result[] = [];
  const evidence: Evidence[] = [];
  const cases: CaseResult[] = [];
  for (const [casePosition, testCase] of definition.entries()) {
    const caseStart = Date.now();
    const firstResult = results.length;
    const browser =
      testCase.kind === "browser" ? new BrowserRunner(origin) : undefined;
    let stopped = false;
    let response: Observed = {};
    let startupError = false;
    try {
      if (browser && Date.now() < deadline) {
        try {
          await browser.start(Math.min(5000, deadline - Date.now()));
        } catch {
          startupError = true;
        }
      }
      for (const [stepPosition, step] of testCase.steps.entries()) {
        const start = Date.now();
        const expected = expectedFor(step);
        const result: Result = {
          position: results.length,
          casePosition,
          stepPosition,
          action: step.action,
          durationMs: 0,
          outcome: "skipped",
          expected,
          observed: {},
          error: null,
        };
        const timeout = Math.min(5000, deadline - start);
        if (!stopped) {
          if (timeout <= 0 || startupError) {
            result.outcome = "error";
            result.error = startupError
              ? "Browser startup failed"
              : "Suite timed out";
          } else if (browser) {
            Object.assign(result, await browser.execute(step, timeout));
          } else if (step.action === "request") {
            const { method, path, body } = step;
            const request = await requestQuote(
              targetId,
              { method, path, body },
              timeout,
            );
            response = request.observed;
            result.observed = response;
            result.error = request.error;
            result.outcome = request.error ? "error" : "passed";
          } else if (step.action === "expectStatus") {
            result.observed =
              response.status === undefined ? {} : { status: response.status };
            result.outcome =
              response.status === step.expected ? "passed" : "failed";
          } else if (step.action === "expectJsonEquals") {
            result.observed =
              response.totalCents === undefined
                ? {}
                : { totalCents: response.totalCents };
            result.outcome =
              response.totalCents === step.expected ? "passed" : "failed";
          }
          result.durationMs = Date.now() - start;
          stopped = result.outcome !== "passed";
          if (stopped && browser && deadline > Date.now()) {
            try {
              const screenshot = await browser.screenshot(
                Math.min(1000, deadline - Date.now()),
              );
              if (screenshot) evidence.push({ casePosition, screenshot });
            } catch {
              // Evidence capture is best effort; retain the original result.
            }
          }
        }
        results.push(result);
      }
    } finally {
      await browser?.close().catch(() => {});
    }
    const caseSteps = results.slice(firstResult);
    const error = caseSteps.find((step) => step.outcome === "error");
    const failed = caseSteps.some((step) => step.outcome === "failed");
    cases.push({
      position: casePosition,
      outcome: error ? "error" : failed ? "failed" : "passed",
      durationMs: Date.now() - caseStart,
      error: error?.error ?? null,
    });
  }
  const outcome = results.some((result) => result.outcome === "error")
    ? "error"
    : results.some((result) => result.outcome === "failed")
      ? "failed"
      : "passed";
  return { outcome, results, evidence, cases };
}
