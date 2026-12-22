import { describe, expect, it } from "vitest";
import { demoStep, ids, runInput, stepSchema } from "./index.js";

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
