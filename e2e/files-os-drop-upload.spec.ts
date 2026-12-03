import { expect, test } from "@playwright/test";
import { gotoApp, twE2e } from "./tw-e2e";

test.describe("Files OS file drop upload", () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.resetUpload();
    await api.openSshTab();
    await api.openLocalFsPanel();
    await expect(page.getByTestId("host-file-manager-panel")).toBeVisible();
    await expect(page.getByTestId("local-fs-contents")).toBeVisible();
  });

  test("dropping a local file onto SSH Files uploads into the current directory", async ({
    page,
  }) => {
    const api = await twE2e(page);
    const localPath = "/tmp/tw-e2e-files-drop.zip";

    await expect(page.getByTestId("files-os-drop-overlay")).toHaveCount(0);

    await api.simulateOsFileDrop([localPath]);

    await expect(page.getByTestId("files-os-drop-overlay")).toHaveCount(0, {
      timeout: 2_000,
    });

    const upload = await api.getLastUpload();
    expect(upload).not.toBeNull();
    expect(upload?.local_paths).toEqual([localPath]);
    expect(typeof upload?.remote_dir).toBe("string");
    expect(String(upload?.remote_dir).length).toBeGreaterThan(0);
  });

  test("dropping onto Terminal still does not upload", async ({ page }) => {
    const api = await twE2e(page);
    await api.resetUpload();

    // Files must not cover the drop point — Terminal alone rejects OS drops.
    await page.getByTestId("host-file-manager-minimize").click();
    await expect(page.getByTestId("host-file-manager-panel")).toHaveCount(0);

    const term = page.locator(
      '[data-testid="terminal-view"].active .terminal-view-inner',
    );
    await expect(term).toBeVisible();
    const box = await term.boundingBox();
    expect(box).toBeTruthy();

    await api.simulateOsFileDrop(["/tmp/tw-e2e-term-drop.txt"], {
      x: box!.x + box!.width / 2,
      y: box!.y + box!.height / 2,
    });

    expect(await api.getLastUpload()).toBeNull();
    await expect(page.getByTestId("files-os-drop-overlay")).toHaveCount(0);
  });
});
