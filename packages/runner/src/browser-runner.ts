import {
  chromium,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import type { Action, Result } from "../../contracts/src/index.js";

export class BrowserRunner {
  private browser?: Browser;
  private context?: BrowserContext;
  private page?: Page;
  private blocked = false;

  constructor(private readonly origin: string) {}

  async start(timeout: number) {
    this.browser = await chromium.launch({ timeout });
    this.context = await this.browser.newContext({ serviceWorkers: "block" });
    await this.context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== this.origin) {
        this.blocked = true;
        await route.abort();
        return;
      }
      // Prevent redirects from bypassing request routing.
      try {
        const response = await route.fetch({ maxRedirects: 0, timeout: 4000 });
        try {
          if (response.status() >= 300 && response.status() < 400) {
            this.blocked = true;
            await route.abort();
          } else {
            await route.fulfill({ response });
          }
        } finally {
          await response.dispose();
        }
      } catch {
        await route.abort().catch(() => {});
      }
    });
    await this.context.routeWebSocket("**/*", (socket) => {
      this.blocked = true;
      void socket.close();
    });
    this.page = await this.context.newPage();
  }

  async execute(
    step: Action,
    timeout: number,
  ): Promise<Pick<Result, "outcome" | "observed" | "error">> {
    const page = this.page;
    if (!page) throw new Error("Browser unavailable");
    const observed: Result["observed"] = {};
    try {
      switch (step.action) {
        case "goto": {
          const response = await page.goto(
            new URL(step.path, this.origin).href,
            { timeout },
          );
          if (!response?.ok()) throw new Error("Navigation failed");
          break;
        }
        case "reload": {
          const response = await page.reload({ timeout });
          if (!response?.ok()) throw new Error("Navigation failed");
          break;
        }
        case "click":
          await page.getByTestId(step.testId).click({ timeout });
          break;
        case "fill":
          await page.getByTestId(step.testId).fill(step.value, { timeout });
          break;
        case "expectText": {
          const locator = page.getByTestId(step.testId);
          try {
            await expect(locator).toHaveText(step.expected, { timeout });
          } catch {
            observed.text = (await locator.allTextContents())
              .join(" ")
              .slice(0, 200);
            return this.blocked
              ? {
                  outcome: "error",
                  observed,
                  error: "Browser network request blocked",
                }
              : { outcome: "failed", observed, error: null };
          }
          observed.text = (await locator.allTextContents())
            .join(" ")
            .slice(0, 200);
          break;
        }
        default:
          throw new Error("Unsupported browser action");
      }
      if (this.blocked)
        return {
          outcome: "error",
          observed,
          error: "Browser network request blocked",
        };
      return { outcome: "passed", observed, error: null };
    } catch {
      return {
        outcome: "error",
        observed,
        error: this.blocked
          ? "Browser network request blocked"
          : "Browser operation failed or timed out",
      };
    }
  }

  async screenshot(timeout: number) {
    return this.page?.screenshot({ timeout, animations: "disabled" });
  }

  async close() {
    try {
      await this.context?.close();
    } finally {
      await this.browser?.close();
    }
  }
}
