import { expect, test, type Page } from "@playwright/test";
import { gotoApp, twE2e } from "./tw-e2e";

async function openLocalFileWisely(page: Page) {
  await page.getByTestId("local-fs-tool").click();
  await page.getByTestId("dock-app-filewisely").click();
  await expect(page.getByTestId("editorwisely-tree")).toBeVisible();
}

function treeDirectory(page: Page, name: string) {
  return page.getByTestId("editorwisely-tree").getByTestId("editorwisely-tree-directory").filter({ hasText: name });
}

function treeFile(page: Page, name: string) {
  return page.getByTestId("editorwisely-tree").getByTestId("editorwisely-tree-file").filter({ hasText: name });
}

test.describe("FileWisely file tree", () => {
  test("keeps manually expanded folders when a file in another folder becomes active", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalDirectory("/tmp/tree-a");
    await api.seedLocalText("/tmp/tree-a/alpha.txt", "alpha document");
    await api.seedLocalDirectory("/tmp/tree-b");
    await api.seedLocalText("/tmp/tree-b/beta.txt", "beta document");
    await openLocalFileWisely(page);

    await treeDirectory(page, "tree-a").click();
    await expect(treeFile(page, "alpha.txt")).toBeVisible();
    await treeDirectory(page, "tree-b").click();
    await treeFile(page, "beta.txt").click();
    await expect(page.getByTestId("editorwisely-editor").locator(".cm-content")).toHaveText("beta document");
    await expect(treeFile(page, "beta.txt")).toHaveClass(/is-active/);

    await expect(treeDirectory(page, "tree-a")).toHaveAttribute("aria-expanded", "true");
    await expect(treeFile(page, "alpha.txt")).toBeVisible();
    expect(await api.getLocalDirectoryListCount("/tmp")).toBe(1);
  });

  test("shows the contents of a folder whose listing resolves to another path", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalDirectory("/tmp/real-target");
    await api.seedLocalText("/tmp/real-target/inside-link.txt", "linked document");
    await api.aliasLocalDirectory("/tmp/linked-folder", "/tmp/real-target");
    await openLocalFileWisely(page);

    await treeDirectory(page, "linked-folder").click();
    await expect(treeFile(page, "inside-link.txt")).toBeVisible();
  });

  test("shows long nested file names in full and scrolls sideways instead of cutting them off", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    const longName = "quarterly-infrastructure-capacity-planning-report-for-production-cluster.yaml";
    await api.seedLocalDirectory("/tmp/deep/level-one/level-two");
    await api.seedLocalText(`/tmp/deep/level-one/level-two/${longName}`, "capacity: 1\n");
    await openLocalFileWisely(page);

    await treeDirectory(page, "deep").click();
    await treeDirectory(page, "level-one").click();
    await treeDirectory(page, "level-two").click();
    const row = treeFile(page, longName);
    await expect(row).toBeVisible();
    await expect.poll(() => row.locator(".editorwisely-tree-name").evaluate((name) => name.scrollWidth <= name.clientWidth)).toBe(true);
    const list = page.getByTestId("editorwisely-tree").locator(".editorwisely-tree-list");
    await expect.poll(() => list.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    const iconBox = await row.locator("svg").first().boundingBox();
    expect(iconBox?.width).toBeGreaterThanOrEqual(14);
  });

  test("scrolls the active file into view and stays inside the window", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalDirectory("/tmp/many");
    for (let index = 1; index <= 200; index += 1) {
      await api.seedLocalText(`/tmp/many/item-${String(index).padStart(3, "0")}.txt`, `item ${index}`);
    }
    await page.getByTestId("local-fs-tool").click();
    await api.simulateLocalFileOpen("/tmp/many/item-200.txt");

    const tree = page.getByTestId("editorwisely-tree");
    const activeRow = treeFile(page, "item-200.txt");
    await expect(activeRow).toHaveClass(/is-active/);
    const list = tree.locator(".editorwisely-tree-list");
    await expect.poll(async () => {
      const listBox = await list.boundingBox();
      const rowBox = await activeRow.boundingBox();
      return !!listBox && !!rowBox && rowBox.y >= listBox.y - 1 && rowBox.y + rowBox.height <= listBox.y + listBox.height + 1;
    }).toBe(true);

    const windowBox = await page.getByTestId("editorwisely-window").boundingBox();
    const treeBox = await tree.boundingBox();
    expect(treeBox!.y + treeBox!.height).toBeLessThanOrEqual(windowBox!.y + windowBox!.height + 1);
    await page.getByTestId("editorwisely-maximize").click();
    await expect(page.getByTestId("editorwisely-window")).toHaveAttribute("data-maximized", "true");
    const maximizedTreeBox = await tree.boundingBox();
    expect(maximizedTreeBox!.y + maximizedTreeBox!.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
  });

  test("resizes with a draggable divider and keeps the width after hiding and showing the tree", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await openLocalFileWisely(page);

    const tree = page.getByTestId("editorwisely-tree");
    const resizer = page.getByTestId("filewisely-tree-resizer");
    await expect(resizer).toBeVisible();
    const before = (await tree.boundingBox())!;
    const handle = (await resizer.boundingBox())!;
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2 + 120, handle.y + handle.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect.poll(async () => Math.round((await tree.boundingBox())!.width - before.width)).toBe(120);
    const resizedWidth = (await tree.boundingBox())!.width;

    await page.getByTestId("editorwisely-tree-toggle").click();
    await expect(tree).toHaveCount(0);
    await expect(resizer).toHaveCount(0);
    await page.getByTestId("editorwisely-tree-toggle").click();
    await expect.poll(async () => (await tree.boundingBox())?.width).toBe(resizedWidth);

    await page.mouse.move(handle.x + 120 + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(0, handle.y + handle.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect.poll(async () => Math.round((await tree.boundingBox())!.width)).toBe(180);
  });

  test("changes folder from the tree header and refreshes without collapsing folders", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalDirectory("/tmp/nav/inner");
    await api.seedLocalText("/tmp/nav/inner/leaf.txt", "leaf document");
    await openLocalFileWisely(page);

    const tree = page.getByTestId("editorwisely-tree");
    const rootLabel = tree.getByTestId("editorwisely-tree-root");
    await expect(rootLabel).toHaveText("tmp");
    await expect(rootLabel).toHaveAttribute("title", "/tmp");

    await tree.getByTestId("editorwisely-tree-choose-folder").click();
    const picker = page.getByRole("dialog", { name: "Choose folder" });
    await picker.getByTestId("markwisely-folder-entry").filter({ hasText: "nav" }).click();
    await picker.getByTestId("markwisely-folder-entry").filter({ hasText: "inner" }).click();
    await picker.getByTestId("markwisely-use-folder").click();
    await expect(picker).toHaveCount(0);
    await expect(rootLabel).toHaveText("inner");
    await expect(treeFile(page, "leaf.txt")).toBeVisible();
    await expect(treeDirectory(page, "e2e-dir")).toHaveCount(0);

    await tree.getByTestId("editorwisely-tree-parent").click();
    await expect(rootLabel).toHaveText("nav");
    await treeDirectory(page, "inner").click();
    await expect(treeFile(page, "leaf.txt")).toBeVisible();

    await api.seedLocalText("/tmp/nav/added-later.txt", "added");
    await api.seedLocalText("/tmp/nav/inner/added-inside.txt", "added inside");
    await expect(treeFile(page, "added-later.txt")).toHaveCount(0);
    await tree.getByTestId("editorwisely-tree-refresh").click();
    await expect(treeFile(page, "added-later.txt")).toBeVisible();
    await expect(treeFile(page, "added-inside.txt")).toBeVisible();
    await expect(treeDirectory(page, "inner")).toHaveAttribute("aria-expanded", "true");
  });

  test("shows hidden files only while the hidden files toggle is on", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalText("/tmp/.env.local", "SECRET=1");
    await openLocalFileWisely(page);

    const toggle = page.getByTestId("editorwisely-tree-hidden-toggle");
    await expect(treeFile(page, "e2e-file.txt")).toBeVisible();
    await expect(treeFile(page, ".env.local")).toHaveCount(0);
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(treeFile(page, ".env.local")).toBeVisible();
    await toggle.click();
    await expect(treeFile(page, ".env.local")).toHaveCount(0);
  });

  test("reports empty and unreadable folders under the folder itself", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalDirectory("/tmp/empty-folder");
    await api.failLocalDirectory("/tmp/locked-folder");
    await openLocalFileWisely(page);

    const tree = page.getByTestId("editorwisely-tree");
    const itemFor = (name: string) => tree.locator(".editorwisely-tree-item").filter({
      has: page.getByTestId("editorwisely-tree-directory").filter({ hasText: name }),
    });
    const emptyItem = itemFor("empty-folder");
    await treeDirectory(page, "empty-folder").click();
    await expect(emptyItem.getByRole("status")).toHaveText("Empty folder");

    const lockedItem = itemFor("locked-folder");
    await treeDirectory(page, "locked-folder").click();
    await expect(lockedItem.getByRole("alert")).toContainText("Permission denied");
    await expect(tree.getByRole("alert")).toHaveCount(1);
    await expect(treeFile(page, "e2e-file.txt")).toBeVisible();
  });
});
