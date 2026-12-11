import { expect, test } from "@playwright/test";
import { gotoApp, twE2e } from "./tw-e2e";

test.describe("SSH connection UI", () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.resetMocks();
  });

  test("ungrouped hosts start expanded and new host can pick a group", async ({ page }) => {
    await page.getByTestId("chrome-new-session").click();
    const group = page.getByTestId("ssh-host-group");
    await expect(group).toBeVisible();
    await expect(group).toHaveValue("__ungrouped__");
    await expect(group.locator("option").first()).toHaveText(/未分组|Ungrouped/);
  });

  test("saved connection click triggers SSH connect invoke", async ({ page }) => {
    const api = await twE2e(page);
    await api.openHomeDirectory();
    await page.getByTestId("home-host-card-e2e-conn-1").click();
    await expect.poll(async () => api.getCreateSshCallCount()).toBeGreaterThan(0);
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
    const req = await api.getLastCreateSsh();
    expect(req).toBeTruthy();
  });

  test("burst clicks on a saved host open only one SSH session", async ({ page }) => {
    const api = await twE2e(page);
    await api.openHomeDirectory();
    const card = page.getByTestId("home-host-card-e2e-conn-1");
    const before = await api.getCreateSshCallCount();
    // Double-click used to open host / host (1); dedupe keeps a single connect_saved.
    await card.dblclick();
    await expect.poll(async () => api.getCreateSshCallCount()).toBe(before + 1);
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
    // Hydrated mock session may already occupy the bar; the saved-host open must not mint (1).
    await expect(page.locator(".tab-bar .tab").filter({ hasText: "E2E Test Host" })).toHaveCount(1);
    await expect(page.locator(".tab-bar .tab").filter({ hasText: "E2E Test Host (1)" })).toHaveCount(0);
    await page.waitForTimeout(400);
    expect(await api.getCreateSshCallCount()).toBe(before + 1);
  });
});
