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
});
