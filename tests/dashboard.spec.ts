import { expect, test } from "@playwright/test";

test("reports both quote outcomes and preserves run history", async ({
  page,
}) => {
  await page.goto("/projects");
  await page.getByRole("link", { name: /Checkout demo/ }).click();
  await page.getByLabel("Suite version").selectOption({ label: "Version 1" });
  const run = page.getByRole("button", { name: "Run check" });
  await expect(run).toBeDisabled();

  await page.getByLabel("Approved target").selectOption({ label: "Build A" });
  await run.click();
  await expect(
    page.getByRole("heading", { name: "Build A report" }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: "Total (cents) 1800 1800" }),
  ).toBeVisible();
  await expect(page.getByText("PASSED", { exact: true }).first()).toBeVisible();

  await page.getByRole("link", { name: /Project history/ }).click();
  await page.getByLabel("Suite version").selectOption({ label: "Version 1" });
  await page.getByLabel("Approved target").selectOption({ label: "Build B" });
  await run.click();
  await expect(
    page.getByRole("heading", { name: "Build B report" }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: "HTTP status 200 200" }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: "Total (cents) 1800 2000" }),
  ).toBeVisible();
  await expect(page.getByText("FAILED", { exact: true }).first()).toBeVisible();

  await page.getByText("Request snapshot", { exact: true }).click();
  await expect(page.getByText(/"totalCents": 1800/)).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("row", { name: "Total (cents) 1800 2000" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Project history/ }).click();
  await expect(
    page.getByRole("link", { name: /Build A PASSED/ }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Build B FAILED/ }).first(),
  ).toBeVisible();
});

test("reports independent browser and API failures with screenshot and text", async ({
  page,
}) => {
  await page.goto("/projects");
  await page.getByRole("link", { name: /Checkout demo/ }).click();
  await expect(page.getByLabel("Suite version")).toHaveValue(
    "10000000-0000-4000-8000-000000000006",
  );
  await page.getByLabel("Approved target").selectOption({ label: "Build B" });
  await page.getByRole("button", { name: "Run check" }).click();
  await expect(
    page.getByRole("heading", { name: "Build B report" }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole("heading", { name: "Browser checkout" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "API quote" })).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "$20.00" }),
  ).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "2000" }),
  ).toBeVisible();
  const screenshot = page.getByRole("img", {
    name: "Browser failure screenshot",
  });
  await expect(screenshot).toBeVisible();
  await expect
    .poll(() =>
      screenshot.evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(page.getByLabel("Text report")).toHaveValue(
    /Browser checkout[\s\S]*API quote[\s\S]*2000/,
  );
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy report" }).click();
  await expect(page.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "2000",
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Browser checkout" }),
  ).toBeVisible();
});
