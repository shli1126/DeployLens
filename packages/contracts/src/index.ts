import { z } from "zod";

export const ids = {
  project: "10000000-0000-4000-8000-000000000001",
  a: "10000000-0000-4000-8000-000000000002",
  b: "10000000-0000-4000-8000-000000000003",
  suite: "10000000-0000-4000-8000-000000000004",
  version: "10000000-0000-4000-8000-000000000005",
} as const;

export const quoteBody = z
  .object({
    sku: z.literal("demo"),
    quantity: z.literal(1),
    coupon: z.literal("SAVE10"),
  })
  .strict();

export const stepSchema = z
  .object({
    method: z.literal("POST"),
    path: z.literal("/api/quote"),
    body: quoteBody,
    expected: z
      .object({
        status: z.number().int().min(100).max(599),
        totalCents: z.number().int().nonnegative(),
      })
      .strict(),
  })
  .strict();
export const stepsSchema = z.array(stepSchema).length(1);
export const runInput = z
  .object({
    suiteVersionId: z.string().uuid(),
    targetId: z.string().uuid(),
  })
  .strict();
export type RunInput = z.infer<typeof runInput>;
export type QuoteStep = z.infer<typeof stepSchema>;
export const demoStep: QuoteStep = {
  method: "POST",
  path: "/api/quote",
  body: { sku: "demo", quantity: 1, coupon: "SAVE10" },
  expected: { status: 200, totalCents: 1800 },
};
export type Outcome = "passed" | "failed" | "error";
export type Observed = { status?: number; totalCents?: number };
export interface Result {
  position: number;
  outcome: Outcome;
  expected: QuoteStep["expected"];
  observed: Observed;
  error: string | null;
}
export interface Run {
  id: string;
  projectId: string;
  buildLabel: string;
  outcome: Outcome;
  createdAt: string;
  durationMs: number;
  expectedSteps: QuoteStep[];
  results: Result[];
}
export interface Project {
  id: string;
  name: string;
  targets: { id: string; buildLabel: string }[];
  suites: {
    id: string;
    name: string;
    versions: { id: string; version: number; steps: QuoteStep[] }[];
  }[];
}
