import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { gotoApp, twE2e } from "./tw-e2e";

test.describe("Settings and locale", () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
  });

  test("opens settings dialog", async ({ page }) => {
    const api = await twE2e(page);
    await api.openSettings();
    await expect(page.locator(".app-settings-dialog, [role='dialog']")).toBeVisible({
      timeout: 10_000,
    });
  });

  test("Home toolbar settings button opens the settings dialog", async ({ page }) => {
    await gotoApp(page, "directory");
    await page.getByTestId("home-settings-button").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("settings-tab-general")).toHaveAttribute("aria-selected", "true");
    await expect(dialog).toContainText(/Version 0\.0\.0|版本 0\.0\.0/);
  });

  test("Models tab lists AI profiles and starts a new one; General keeps the version", async ({ page }) => {
    const api = await twE2e(page);
    await api.openSettings();
    await page.getByTestId("settings-tab-models").click();
    const models = page.getByTestId("settings-models");
    await expect(models).toContainText("E2E Alt");
    await expect(models.getByRole("button", { name: /Use|使用/ })).toBeVisible();
    await models.getByRole("button", { name: /^(New|新建)/ }).click();
    await expect(models.locator(".ai-engineer-type-card").first()).toBeVisible();
    await page.getByTestId("settings-tab-general").click();
    await expect(page.getByRole("dialog")).toContainText(/Version 0\.0\.0|版本 0\.0\.0/);
  });

  test("Agents tab detects local agent CLIs and honours a chosen install folder", async ({ page }) => {
    const installDir = mkdtempSync(join(tmpdir(), "tw-agent-"));
    const fakeCodex = join(installDir, "codex");
    writeFileSync(fakeCodex, "#!/bin/sh\nexit 0\n");
    chmodSync(fakeCodex, 0o755);
    try {
      const api = await twE2e(page);
      await api.openSettings();
      await page.getByTestId("settings-tab-agents").click();
      for (const kind of ["cursor", "codex", "claude"]) {
        const row = page.getByTestId(`settings-agent-${kind}`);
        await expect(row).toBeVisible();
        await expect(row).not.toHaveAttribute("data-status", "unknown", { timeout: 30_000 });
      }
      await expect(page.getByTestId("settings-agent-dir-codex")).not.toContainText(installDir);

      await api.setNextDialogOpenResult(installDir);
      await page.getByTestId("settings-agent-choose-codex").click();
      await expect(page.getByTestId("settings-agent-dir-codex")).toContainText(installDir);
      await expect(page.getByTestId("settings-agent-binary-codex")).toContainText(fakeCodex, {
        timeout: 30_000,
      });
      await expect(page.getByTestId("settings-agent-codex")).not.toHaveAttribute(
        "data-status",
        "install_needed",
      );

      await page.getByTestId("settings-agent-clear-codex").click();
      await expect(page.getByTestId("settings-agent-dir-codex")).not.toContainText(installDir);
      await expect(page.getByTestId("settings-agent-binary-codex")).not.toContainText(fakeCodex, {
        timeout: 30_000,
      });
    } finally {
      rmSync(installDir, { recursive: true, force: true });
    }
  });

  test("shows the app version in settings", async ({ page }) => {
    const api = await twE2e(page);
    await api.openSettings();
    await expect(page.getByRole("dialog")).toContainText(/Version 0\.0\.0|版本 0\.0\.0/);
  });

  test("locale toggle keeps Home chat collapsed until requested", async ({ page }) => {
    await expect(page.getByTestId("home-work-chat")).toBeHidden();
    await page.getByTestId("locale-switcher-trigger").click();
    await expect(page.getByTestId("locale-switcher-menu")).toBeVisible();
    await page.getByTestId("locale-option-zh-CN").click();
    await expect(page.getByTestId("home-local-chat")).toBeVisible();
    await expect(page.getByTestId("home-work-chat")).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await page.getByTestId("ai-engineer-tool").click();
    await expect(page.getByTestId("home-work-chat")).toBeVisible();
  });
});
