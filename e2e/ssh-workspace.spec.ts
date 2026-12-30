import { expect, test } from "@playwright/test";
import { gotoApp, twE2e } from "./tw-e2e";

test.describe("SSH terminal workspace", () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
  });

  test("shows terminal view for mock session", async ({ page }) => {
    await expect(page.getByTestId("terminal-view")).toBeVisible({ timeout: 15_000 });
  });

  test("displays mocked shell prompt", async ({ page }) => {
    await expect(page.getByTestId("terminal-view")).toBeVisible({ timeout: 15_000 });
    const api = await twE2e(page);
    await api.emitTerminalPrompt("e2e@127.0.0.1:~$ ");
    await expect(page.locator(".xterm-rows")).toContainText(/e2e@127.0.0.1/, {
      timeout: 15_000,
    });
  });

  test("terminal padding matches the canvas in both themes", async ({ page }) => {
    const view = page.getByTestId("terminal-view");
    await expect(view).toBeVisible({ timeout: 15_000 });

    const colors = () =>
      view.evaluate((element) => {
        const inner = element.querySelector(".terminal-view-inner");
        const canvas = element.querySelector(".xterm-scrollable-element");
        if (!inner || !canvas) throw new Error("terminal canvas missing");
        return {
          padding: getComputedStyle(inner).backgroundColor,
          canvas: getComputedStyle(canvas).backgroundColor,
        };
      });

    const dark = await colors();
    expect(dark.canvas).toBe("rgb(20, 24, 31)");
    expect(dark.padding).toBe(dark.canvas);

    if ((await page.locator("html").getAttribute("data-theme")) !== "light") {
      await page.getByTestId("theme-switcher-trigger").click();
      await page.getByTestId("theme-option-light").click();
    }
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const light = await colors();
    expect(light.canvas).toBe("rgb(255, 255, 255)");
    expect(light.padding).toBe(light.canvas);
  });

  test("shows saved connections in the Home directory", async ({ page }) => {
    await page.getByTestId("home-directory-button").click();
    await expect(page.getByTestId("home-host-card-e2e-conn-1")).toBeVisible();
  });
});
