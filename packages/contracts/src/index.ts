import { z } from "zod";

export const ids = {
  project: "10000000-0000-4000-8000-000000000001",
  a: "10000000-0000-4000-8000-000000000002",
  b: "10000000-0000-4000-8000-000000000003",
  suite: "10000000-0000-4000-8000-000000000004",
  version: "10000000-0000-4000-8000-000000000005",
  version2: "10000000-0000-4000-8000-000000000006",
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
export type Observed = { status?: number; totalCents?: number; text?: string };
export interface Result {
  position: number;
  outcome: Outcome | "skipped";
  casePosition?: number;
  stepPosition?: number;
  action?: string;
  durationMs?: number;
  expected: Observed;
  observed: Observed;
  error: string | null;
}
export interface CaseResult {
  position: number;
  outcome: Outcome;
  durationMs: number;
  error: string | null;
}
export interface Run {
  id: string;
  projectId: string;
  buildLabel: string;
  outcome: Outcome;
  createdAt: string;
  durationMs: number;
  expectedSteps: SuiteDefinition;
  artifacts?: Artifact[];
  cases?: CaseResult[];
  results: Result[];
}
export interface Project {
  id: string;
  name: string;
  targets: { id: string; buildLabel: string }[];
  suites: {
    id: string;
    name: string;
    versions: { id: string; version: number; steps: SuiteDefinition }[];
  }[];
}

// Phase 2 supports a narrow, declarative test protocol.
const control = z.enum(["add-product", "coupon", "apply-coupon", "total"]);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("goto"), path: z.literal("/") }).strict(),
  z
    .object({
      action: z.literal("click"),
      testId: z.enum(["add-product", "apply-coupon"]),
    })
    .strict(),
  z
    .object({
      action: z.literal("fill"),
      testId: z.literal("coupon"),
      value: z.literal("SAVE10"),
    })
    .strict(),
  z
    .object({
      action: z.literal("expectText"),
      testId: control,
      expected: z.string().min(1).max(100),
    })
    .strict(),
  z.object({ action: z.literal("reload") }).strict(),
  z
    .object({
      action: z.literal("request"),
      method: z.literal("POST"),
      path: z.literal("/api/quote"),
      body: quoteBody,
    })
    .strict(),
  z
    .object({
      action: z.literal("expectStatus"),
      expected: z.number().int().min(100).max(599),
    })
    .strict(),
  z
    .object({
      action: z.literal("expectJsonEquals"),
      field: z.literal("totalCents"),
      expected: z.number().int().nonnegative(),
    })
    .strict(),
]);
export type Action = z.infer<typeof actionSchema>;
export const caseSchema = z
  .object({
    name: z.string().min(1).max(100),
    kind: z.enum(["browser", "api"]),
    steps: z.array(actionSchema).min(1).max(20),
  })
  .strict()
  .superRefine((testCase, ctx) => {
    const apiActions = ["request", "expectStatus", "expectJsonEquals"];
    let requested = false;
    let assertion = false;
    for (const [index, step] of testCase.steps.entries()) {
      const isApi = apiActions.includes(step.action);
      if (isApi !== (testCase.kind === "api")) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", index],
          message: "Action does not match case kind",
        });
      }
      if (step.action === "request") requested = true;
      if (
        step.action === "expectStatus" ||
        step.action === "expectJsonEquals"
      ) {
        assertion = true;
        if (!requested)
          ctx.addIssue({
            code: "custom",
            path: ["steps", index],
            message: "Request required before assertion",
          });
      }
      if (step.action === "expectText") assertion = true;
    }
    if (!assertion)
      ctx.addIssue({
        code: "custom",
        message: "At least one assertion is required",
      });
  });
export const casesSchema = z.array(caseSchema).min(1).max(10);
export const suiteDefinitionSchema = z.union([stepsSchema, casesSchema]);
export type TestCase = z.infer<typeof caseSchema>;
export type SuiteDefinition = z.infer<typeof suiteDefinitionSchema>;
export function isLegacySuite(steps: SuiteDefinition): steps is QuoteStep[] {
  return "method" in steps[0];
}
export const demoCases: TestCase[] = [
  {
    name: "Browser checkout",
    kind: "browser",
    steps: [
      { action: "goto", path: "/" },
      { action: "click", testId: "add-product" },
      { action: "fill", testId: "coupon", value: "SAVE10" },
      { action: "click", testId: "apply-coupon" },
      { action: "reload" },
      { action: "expectText", testId: "total", expected: "$18.00" },
    ],
  },
  {
    name: "API quote",
    kind: "api",
    steps: [
      {
        action: "request",
        method: "POST",
        path: "/api/quote",
        body: demoStep.body,
      },
      { action: "expectStatus", expected: 200 },
      { action: "expectJsonEquals", field: "totalCents", expected: 1800 },
    ],
  },
];
export interface Artifact {
  id: string;
  casePosition: number;
  expiresAt: string;
}
