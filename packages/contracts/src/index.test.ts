import { describe, expect, it } from "vitest";
import {
  demoStep,
  ids,
  runInput,
  stepSchema,
  casesSchema,
  demoCases,
  suiteDefinitionSchema,
} from "./index.js";

describe("approved request contracts", () => {
  it("accepts the deterministic quote", () =>
    expect(stepSchema.parse(demoStep)).toEqual(demoStep));
  it("rejects external and unlisted paths", () => {
    for (const path of ["https://example.org", "//example.org", "/api/other"]) {
      expect(stepSchema.safeParse({ ...demoStep, path }).success).toBe(false);
    }
  });
  it("rejects caller headers and target URLs", () => {
    expect(
      stepSchema.safeParse({
        ...demoStep,
        headers: { authorization: "secret" },
      }).success,
    ).toBe(false);
    expect(
      runInput.safeParse({
        suiteVersionId: ids.version,
        targetId: ids.a,
        url: "http://example.org",
      }).success,
    ).toBe(false);
  });
});

describe("typed test cases", () => {
  it("validates both demo cases and preserves the old protocol", () => {
    expect(casesSchema.parse(demoCases)).toEqual(demoCases);
    expect(suiteDefinitionSchema.parse([demoStep])).toEqual([demoStep]);
  });
  it("rejects missing assertions, excessive steps and unsupported actions", () => {
    const browser = demoCases[0];
    expect(
      casesSchema.safeParse([
        { ...browser, steps: [{ action: "goto", path: "/" }] },
      ]).success,
    ).toBe(false);
    expect(
      casesSchema.safeParse([
        { ...browser, steps: Array(21).fill(browser.steps.at(-1)) },
      ]).success,
    ).toBe(false);
    expect(
      casesSchema.safeParse([
        {
          ...browser,
          steps: [
            { action: "goto", path: "https://example.com" },
            browser.steps.at(-1),
          ],
        },
      ]).success,
    ).toBe(false);
    expect(
      casesSchema.safeParse([
        {
          ...browser,
          steps: [{ action: "click", selector: "body" }, browser.steps.at(-1)],
        },
      ]).success,
    ).toBe(false);
    expect(
      casesSchema.safeParse([
        {
          ...browser,
          steps: [{ action: "eval", code: "1" }, browser.steps.at(-1)],
        },
      ]).success,
    ).toBe(false);
    expect(
      casesSchema.safeParse([
        { ...demoCases[1], steps: [{ action: "expectStatus", expected: 200 }] },
      ]).success,
    ).toBe(false);
  });
});
