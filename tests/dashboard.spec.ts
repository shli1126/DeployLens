import { expect, test } from "@playwright/test";

test("reports both quote outcomes and preserves run history", async ({
  page,
}) => {
  await page.goto("/projects");
  await page.getByRole("link", { name: /Checkout demo/ }).click();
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
