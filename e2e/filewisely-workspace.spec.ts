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

test.describe("FileWisely welcome and workspace", () => {
  test("offers a new file instead of a Markdown-only document", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await openLocalFileWisely(page);

    const create = page.getByTestId("markwisely-new-document");
    await expect(create).toHaveText("New file");
    await expect(page.getByTestId("markwisely-home")).not.toContainText("New Markdown");
    await expect(page.locator(".markwisely-empty")).toHaveText("Files you open will appear here.");
  });

  test("places the tree collapse control to the left of the folder name", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await openLocalFileWisely(page);

    const toggle = page.getByTestId("editorwisely-tree-toggle");
    const root = page.getByTestId("editorwisely-tree-root");
    await expect(toggle).toBeVisible();
    const toggleBox = (await toggle.boundingBox())!;
    const rootBox = (await root.boundingBox())!;
    expect(toggleBox.x + toggleBox.width).toBeLessThanOrEqual(rootBox.x + 1);
    expect(Math.abs(toggleBox.y - rootBox.y)).toBeLessThan(24);

    await toggle.click();
    await expect(page.getByTestId("editorwisely-tree")).toBeHidden();
    const workspace = (await page.getByTestId("filewisely-workspace").boundingBox())!;
    const collapsed = (await toggle.boundingBox())!;
    expect(collapsed.x).toBeLessThanOrEqual(workspace.x + 16);
    expect(collapsed.y).toBeLessThanOrEqual(workspace.y + 16);
  });

  test("lets Markdown use the editor width after the window grows", async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 700 });
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalText("/tmp/e2e-dir/wide-note.md", "# Wide\n\nA paragraph that should use the editor width.\n");
    await openLocalFileWisely(page);
    await treeDirectory(page, "e2e-dir").click();
    await treeFile(page, "wide-note.md").click();
    const editor = page.getByTestId("markwisely-editor-view");
    await expect(editor.locator(".vditor-ir")).toBeVisible({ timeout: 30_000 });
    await page.setViewportSize({ width: 1600, height: 1000 });
    await expect.poll(async () => {
      const host = await editor.boundingBox();
      const content = await editor.locator(".vditor-ir .vditor-reset").boundingBox();
      if (!host || !content || host.width <= 0) return 0;
      return content.width / host.width;
    }).toBeGreaterThan(0.85);
  });
});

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

test.describe("FileWisely content chrome", () => {
  test("uses a readable dark editor and active tab", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalText("/tmp/e2e-dir/theme-sample.txt", "theme sample\n");
    await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
    await openLocalFileWisely(page);
    await treeDirectory(page, "e2e-dir").click();
    await treeFile(page, "theme-sample.txt").click();

    const editorBackground = await page.getByTestId("editorwisely-editor").evaluate((host) => {
      let current: Element | null = host.querySelector(".cm-content") ?? host;
      while (current) {
        const color = getComputedStyle(current).backgroundColor;
        const parts = color.match(/[\d.]+/g)?.map(Number) ?? [];
        if (parts.length === 3 || (parts.length >= 4 && parts[3] > 0.2)) return color;
        current = current.parentElement;
      }
      return "transparent";
    });
    expect(editorBackground).not.toBe("rgb(255, 255, 255)");

    const contrast = await page.getByTestId("filewisely-document-tabs").getByRole("tab", { selected: true }).evaluate((tab) => {
      const opaqueBackground = (element: Element | null) => {
        let current = element;
        while (current) {
          const color = getComputedStyle(current).backgroundColor;
          const parts = color.match(/[\d.]+/g)?.map(Number) ?? [];
          if (parts.length === 3 || (parts.length >= 4 && parts[3] > 0.2)) return color;
          current = current.parentElement;
        }
        return "rgb(0, 0, 0)";
      };
      const style = getComputedStyle(tab);
      const parse = (color: string) => color.match(/\d+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
      const channel = (value: number) => {
        const scaled = value / 255;
        return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (color: string) => {
        const [red, green, blue] = parse(color);
        return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
      };
      const foreground = luminance(style.color);
      const background = luminance(opaqueBackground(tab));
      const lighter = Math.max(foreground, background);
      const darker = Math.min(foreground, background);
      return (lighter + 0.05) / (darker + 0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
  });

  test("keeps Markdown controls on one row and text controls on one row", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalText("/tmp/e2e-dir/toolbar-note.md", "# Toolbar\n");
    await api.seedLocalText("/tmp/e2e-dir/toolbar-note.txt", "toolbar\n");
    await openLocalFileWisely(page);
    await treeDirectory(page, "e2e-dir").click();
    await treeFile(page, "toolbar-note.md").click();
    await expect(page.getByTestId("markwisely-editor-view")).toBeVisible();

    const markdownTops = await page.evaluate(() => {
      const ids = ["markwisely-sidebar-toggle", "markwisely-view-mode-toggle", "markwisely-document-actions", "markwisely-outline-toggle"];
      return ids.map((id) => document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect().top ?? null);
    });
    expect(markdownTops.every((top) => top !== null)).toBe(true);
    expect(Math.max(...markdownTops as number[]) - Math.min(...markdownTops as number[])).toBeLessThanOrEqual(1);

    await treeFile(page, "toolbar-note.txt").click();
    const textTops = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll("button")].filter((button) => button.getAttribute("aria-label") === "Find and replace" || button.getAttribute("aria-label") === "Save");
      return buttons.map((button) => button.getBoundingClientRect().top);
    });
    expect(textTops).toHaveLength(2);
    expect(Math.abs(textTops[0] - textTops[1])).toBeLessThanOrEqual(1);
  });
});

test.describe("FileWisely welcome", () => {
  test("opens text and Markdown from one picker and lists both as recent files", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalText("/tmp/welcome-note.txt", "welcome text");
    await api.seedLocalText("/tmp/welcome-note.md", "# Welcome");
    await openLocalFileWisely(page);
    await expect(page.getByTestId("filewisely-open-text")).toHaveCount(0);

    const openFromWelcome = async (name: string) => {
      await page.getByTestId("markwisely-open-document").click();
      await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
      const picker = page.getByRole("dialog", { name: "Open file" });
      await picker.getByTestId("markwisely-file-entry").filter({ hasText: name }).click();
    };

    await page.getByTestId("markwisely-open-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    const picker = page.getByRole("dialog", { name: "Open file" });
    await expect(picker.getByTestId("markwisely-file-entry").filter({ hasText: "welcome-note.txt" })).toBeVisible();
    await expect(picker.getByTestId("markwisely-file-entry").filter({ hasText: "welcome-note.md" })).toBeVisible();
    await picker.getByTestId("markwisely-file-entry").filter({ hasText: "welcome-note.txt" }).click();
    await expect(page.getByTestId("editorwisely-editor").locator(".cm-content")).toHaveText("welcome text");

    await page.getByRole("button", { name: "Close welcome-note.txt" }).click();
    await openFromWelcome("welcome-note.md");
    await expect(page.getByTestId("markwisely-editor-view")).toContainText("Welcome");
    await expect(page.getByTestId("markwisely-save-status")).toHaveCount(0);

    await page.getByRole("button", { name: "Close welcome-note.md" }).click();
    await expect(page.getByTestId("markwisely-home")).toBeVisible();
    const recents = page.getByTestId("markwisely-recent");
    await expect(recents).toHaveCount(2);
    await expect(recents.nth(0)).toContainText("welcome-note.md");
    await expect(recents.nth(1)).toContainText("welcome-note.txt");
  });
});
