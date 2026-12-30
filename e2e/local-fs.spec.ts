import { expect, test } from "@playwright/test";
import { gotoApp, twE2e } from "./tw-e2e";

test.describe("Local FS panel", () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.openLocalFsPanel();
  });

  test("local Files uses Finder navigation, metadata columns, and local context actions", async ({ page }) => {
    const api = await twE2e(page);
    await api.openHome();
    await api.openLocalDesktopFiles();
    const panel = page.getByTestId("host-file-manager-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId("local-fs-tree")).toBeVisible();
    await expect(panel.getByTestId("local-fs-contents")).toBeVisible();
    for (const column of ["Name", "Kind", "Date Last Opened"]) {
      await expect(panel.getByRole("columnheader", { name: column })).toBeVisible();
    }

    const original = panel.locator('[data-path="/tmp/e2e-file.txt"]');
    await original.click({ button: "right" });
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem", { name: "Duplicate" })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Download file" })).toHaveCount(0);
    await menu.getByRole("menuitem", { name: "Duplicate" }).click();
    await expect(panel.locator('[data-path="/tmp/e2e-file copy.txt"]')).toBeVisible();

    const copy = panel.locator('[data-path="/tmp/e2e-file copy.txt"]');
    await copy.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Rename" }).click();
    await page.getByTestId("local-files-action-input").fill("e2e-renamed.txt");
    await page.getByTestId("local-files-action-confirm").click();
    await expect(panel.locator('[data-path="/tmp/e2e-renamed.txt"]')).toBeVisible();

    await panel.getByTestId("local-files-new-folder").click();
    await page.getByTestId("local-files-action-input").fill("e2e-created-folder");
    await page.getByTestId("local-files-action-confirm").click();
    await expect(panel.locator('.local-fs-row[data-path="/tmp/e2e-created-folder"]')).toBeVisible();

    page.once("dialog", (dialog) => dialog.dismiss());
    await panel.locator('[data-path="/tmp/e2e-renamed.txt"]').click({ button: "right" });
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await expect(panel.locator('[data-path="/tmp/e2e-renamed.txt"]')).toBeVisible();

    page.once("dialog", (dialog) => dialog.accept());
    await panel.locator('[data-path="/tmp/e2e-renamed.txt"]').click({ button: "right" });
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await expect(panel.locator('[data-path="/tmp/e2e-renamed.txt"]')).toHaveCount(0);
  });

  test("double-clicking local text opens it in a normal EditorWisely window", async ({ page }) => {
    const api = await twE2e(page);
    await api.openHome();
    await api.seedLocalText("/tmp/e2e-open-in-editor.txt", "opened from local Files");
    await api.openLocalDesktopFiles();

    const files = page.getByTestId("host-file-manager-panel");
    const file = files.locator('[data-path="/tmp/e2e-open-in-editor.txt"]');
    await expect(file).toBeVisible();
    await file.dblclick();

    const filesPanel = page.getByTestId("host-file-manager-panel");
    const editor = page.getByTestId("editorwisely-window");
    await expect(editor).toBeVisible();
    await expect(editor).toHaveAttribute("data-maximized", "false");
    const treeToggle = editor.getByTestId("editorwisely-tree-toggle");
    await expect(treeToggle).toHaveAttribute("aria-pressed", "false");
    await expect(editor.getByTestId("editorwisely-tree")).toHaveCount(0);
    await treeToggle.click();
    await expect(treeToggle).toHaveAttribute("aria-pressed", "true");
    await expect(editor.getByTestId("editorwisely-tree")).toBeVisible();
    const filesBox = await filesPanel.boundingBox();
    const editorBox = await editor.boundingBox();
    expect(filesBox && editorBox).toBeTruthy();
    expect(filesBox!.x === editorBox!.x && filesBox!.y === editorBox!.y).toBe(false);
    await editor.getByTestId("editorwisely-maximize").click();
    await expect(editor).toHaveAttribute("data-maximized", "true");
    await page.getByTestId("editorwisely-maximize").click();
    await expect(editor).toHaveAttribute("data-maximized", "false");
    await expect(editor.getByTestId("editorwisely-editor").locator(".cm-content"))
      .toHaveText("opened from local Files");
  });

  test("double-clicking SSH Markdown opens it in FileWisely", async ({ page }) => {
    const files = page.getByTestId("host-file-manager-panel");
    const file = files.locator('[data-path="/home/e2e/guide.md"]');
    await expect(file).toBeVisible();
    await file.dblclick();

    const workspace = page.getByTestId("editorwisely-window");
    await expect(workspace).toBeVisible();
    await expect(workspace).toHaveAttribute("data-maximized", "false");
    await expect(workspace.locator(".vditor-ir")).toContainText("UNIQUE_WYSIWYG_MARKER_42", { timeout: 30_000 });
    await expect(page.getByTestId("preview-markdown-layout")).toHaveCount(0);
  });

  test("double-clicking SSH text opens it in a normal EditorWisely window", async ({ page }) => {
    const files = page.getByTestId("host-file-manager-panel");
    const file = files.locator('[data-path="/var/log/app.log"]');
    await expect(file).toBeVisible();
    await file.dblclick();

    const editor = page.getByTestId("editorwisely-window");
    await expect(editor).toBeVisible();
    await expect(editor).toHaveAttribute("data-maximized", "false");
    await expect(editor.getByTestId("editorwisely-tree-toggle")).toHaveAttribute("aria-pressed", "false");
    await expect(editor.getByTestId("editorwisely-tree")).toHaveCount(0);
    await expect(editor.getByTestId("editorwisely-editor").locator(".cm-content"))
      .toHaveText("remote text");
  });

  test("EditorWisely tree expands to the active SSH file directory", async ({ page }) => {
    const api = await twE2e(page);
    api.enableNestedEditorTreeFixture();
    await api.openEditorWiselyDocument("/home/e2e/editor-tree-fixture/src/vision/vision_pipeline.cpp");

    const editor = page.getByTestId("editorwisely-window");
    await expect(editor).toBeVisible();
    const tree = editor.getByTestId("editorwisely-tree");
    for (const directory of ["editor-tree-fixture", "src", "vision"]) {
      await expect(tree.getByTestId("editorwisely-tree-directory").filter({ hasText: directory }))
        .toHaveAttribute("aria-expanded", "true");
    }
    const activeFile = tree.getByTestId("editorwisely-tree-file").filter({ hasText: "vision_pipeline.cpp" });
    await expect(activeFile).toBeVisible();
    await expect(activeFile).toHaveClass(/is-active/);
    await expect(activeFile.locator("[data-file-icon='file-type-cpp']")).toBeVisible();
  });

  test("opens desktop + file manager float with file tree", async ({ page }) => {
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible({
      timeout: 15_000,
    });
    const panel = page.getByTestId("host-file-manager-panel");
    await expect(panel).toBeVisible();
    await expect(panel.locator(".desktop-app-window-title")).toHaveText("Files");
    await expect(page.getByTestId("host-file-manager-minimize")).toBeVisible();
    await expect(page.getByTestId("host-file-manager-close")).toBeVisible();
    await expect(page.getByTestId("local-fs-split")).toBeVisible();
  });

  test("local Files can be dragged into the Dock area while the Dock stays clickable", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    const api = await twE2e(page);
    await api.openHome();
    await api.openLocalDesktopFiles();

    const app = page.getByTestId("host-file-manager-panel");
    const float = page.getByTestId("host-file-manager-float");
    const title = app.getByTestId("desktop-app-window-title");
    const dock = page.getByTestId("host-desktop-dock");
    const dockApp = page.getByTestId("dock-app-ai-local");
    const before = await float.boundingBox();
    const titleBox = await title.boundingBox();
    const dockBox = await dock.boundingBox();
    expect(before && titleBox && dockBox).toBeTruthy();

    await page.mouse.move(titleBox!.x + titleBox!.width / 2, titleBox!.y + titleBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(titleBox!.x + titleBox!.width / 2, titleBox!.y + titleBox!.height / 2 + 700, { steps: 8 });
    await page.mouse.up();

    const moved = await float.boundingBox();
    expect(moved).toBeTruthy();
    expect(moved!.y + moved!.height).toBeGreaterThan(dockBox!.y);
    const dockHit = await dockApp.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        ?.closest(".host-desktop-dock") != null;
    });
    expect(dockHit).toBe(true);
    await dockApp.click();
    await expect(dockApp).toHaveAttribute("data-state", "open");
  });

  test("Linux file metadata stays in list view and icon view shows filenames only", async ({ page }) => {
    const panel = page.getByTestId("host-file-manager-panel");
    await expect(panel.getByText("Kind")).toBeVisible();
    await expect(panel.getByText("Date Last Opened")).toBeVisible();
    await expect(panel.getByText("Permissions")).toHaveCount(0);
    const row = panel.locator('[data-path="/var/log/app.log"]');
    const expectedOpened = new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(1_729_700_000_125));
    await expect(row).toContainText("Log");
    await expect(row).toContainText(expectedOpened);
    await expect(row).not.toContainText("-rw-r-----");

    await panel.getByRole("button", { name: "Icon view" }).click();
    const card = panel.locator('[data-path="/var/log/app.log"]');
    await expect(card).toContainText("app.log");
    await expect(card.locator(".local-fs-grid-meta")).toHaveCount(0);
    await expect(card).not.toContainText("Log");
    await expect(card).not.toContainText(expectedOpened);
  });

  test("file list sorts by name, kind, and last opened time when their headers are activated", async ({ page }) => {
    const panel = page.getByTestId("host-file-manager-panel");
    const rows = panel.locator(".local-fs-row-name");

    await expect(panel.getByTestId("local-fs-sort-opened").locator(".."))
      .toHaveAttribute("aria-sort", "descending");

    await panel.getByTestId("local-fs-sort-name").click();
    await expect(panel.getByTestId("local-fs-sort-name").locator(".."))
      .toHaveAttribute("aria-sort", "ascending");
    await expect(rows).toHaveText(["logs", "app.log", "guide.md"]);
    await panel.getByTestId("local-fs-sort-name").click();
    await expect(rows).toHaveText(["logs", "guide.md", "app.log"]);

    await panel.getByTestId("local-fs-sort-kind").click();
    await expect(panel.getByTestId("local-fs-sort-kind").locator(".."))
      .toHaveAttribute("aria-sort", "ascending");
    await panel.getByTestId("local-fs-sort-kind").click();
    await expect(panel.getByTestId("local-fs-sort-kind").locator(".."))
      .toHaveAttribute("aria-sort", "descending");

    await panel.getByTestId("local-fs-sort-opened").click();
    await expect(panel.getByTestId("local-fs-sort-opened").locator(".."))
      .toHaveAttribute("aria-sort", "ascending");
  });

  test("each list header is one clickable cell with no dead gap between columns", async ({ page }) => {
    const panel = page.getByTestId("host-file-manager-panel");
    const kindCell = panel.getByTestId("local-fs-sort-kind").locator("..");
    const cell = await kindCell.boundingBox();
    expect(cell).not.toBeNull();
    await page.mouse.click(cell!.x + cell!.width - 2, cell!.y + cell!.height - 2);
    await expect(kindCell).toHaveAttribute("aria-sort", "ascending");

    const boxes = [];
    for (const field of ["name", "kind", "opened"]) {
      const box = await panel.getByTestId(`local-fs-sort-${field}`).boundingBox();
      expect(box).not.toBeNull();
      boxes.push(box!);
    }
    for (let i = 1; i < boxes.length; i += 1) {
      const gap = boxes[i].x - (boxes[i - 1].x + boxes[i - 1].width);
      expect(gap).toBeLessThanOrEqual(1);
    }
  });

  test("file actions remain available from Desktop", async ({ page }) => {
    const panel = page.getByTestId("host-file-manager-panel");
    const row = panel.locator('[data-path="/var/log/app.log"]');
    await row.click({ button: "right" });
    const menu = page.getByRole("menu", { name: "Remote file actions" });
    await expect(menu.getByRole("menuitem", { name: "Download file" })).toBeVisible({ timeout: 1_000 });
    await expect(menu.getByRole("menuitem", { name: "Edit & preview" })).toBeVisible({ timeout: 1_000 });
    await expect(menu.getByRole("menuitem", { name: "Send to chat" })).toBeVisible({ timeout: 1_000 });
    await expect(menu.getByRole("menuitem", { name: "Send to another server" })).toBeVisible({ timeout: 1_000 });
    await expect(menu.getByRole("menuitem", { name: "Rename" })).toBeVisible({ timeout: 1_000 });
    await expect(menu.getByRole("menuitem", { name: "Delete" })).toBeVisible({ timeout: 1_000 });
    await expect(menu.getByRole("menuitem", { name: "Move to directory" })).toBeVisible({ timeout: 1_000 });
    await expect(page.getByRole("menuitem", { name: "Run in Terminal" })).toHaveCount(0);
    await menu.getByRole("menuitem", { name: "Copy file name" }).click();
    await panel.locator('[data-testid="local-fs-contents"]').click({ button: "right", position: { x: 20, y: 20 } });
    await expect(page.getByRole("menuitem", { name: "Upload" })).toBeVisible({ timeout: 1_000 });
  });

  test("runs a shell script from the current SSH session context menu", async ({ page }) => {
    const api = await twE2e(page);
    const openedDirectory = await api.getLastEnterDirectory();
    const directory = String(openedDirectory?.remote_path ?? "/home/e2e");
    const scriptPath = `${directory.replace(/\/$/, "")}/run me.sh`;
    await api.seedRemotePath(scriptPath);
    const panel = page.getByTestId("host-file-manager-panel");
    await panel.getByRole("button", { name: "Refresh" }).click();
    const script = panel.locator(`[data-path="${scriptPath}"]`);
    await expect(script).toBeVisible();
    await script.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Run in Terminal" }).click();
    await expect.poll(() => api.getLastTerminalCommand(), { timeout: 5_000 }).toEqual({
      session_id: "e2e-ssh-session-1",
      command: `cd -- '${directory}' && '/bin/bash' './run me.sh'\r`,
    });
  });

  test("runs an unknown-extension file from its shebang", async ({ page }) => {
    const api = await twE2e(page);
    const openedDirectory = await api.getLastEnterDirectory();
    const directory = String(openedDirectory?.remote_path ?? "/home/e2e");
    const scriptPath = `${directory.replace(/\/$/, "")}/job.task`;
    await api.seedRemotePath(scriptPath);
    const panel = page.getByTestId("host-file-manager-panel");
    await panel.getByRole("button", { name: "Refresh" }).click();
    const script = panel.locator(`[data-path="${scriptPath}"]`);
    await expect(script).toBeVisible();
    await script.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Run in Terminal" }).click();
    await expect.poll(() => api.getLastTerminalCommand(), { timeout: 5_000 }).toEqual({
      session_id: "e2e-ssh-session-1",
      command: `cd -- '${directory}' && '/usr/bin/env' 'node' './job.task'\r`,
    });
  });

  test("file manager has path-bar search and chrome", async ({ page }) => {
    const panel = page.getByTestId("host-file-manager-panel");
    await expect(panel).toBeVisible();
    const locateButton = panel.getByRole("button", { name: "Current directory" });
    expect(await locateButton.count()).toBe(0);
    await expect(panel.getByRole("button", { name: "Refresh" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Show hidden files" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "List view" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Icon view" })).toBeVisible();
    await expect(page.getByTestId("file-manager-search")).toBeVisible();
    await expect(page.getByTestId("local-fs-split")).toBeVisible();
    await expect(page.getByTestId("local-fs-contents")).toBeVisible();
    await expect(page.getByTestId("local-fs-path-breadcrumb")).toBeVisible();
    await expect(page.getByTestId("local-fs-crumb-root")).toBeVisible();

    await page.getByTestId("host-file-manager-minimize").click();
    await expect(panel).toHaveCount(0);
    await page.getByTestId("dock-app-files").click();
    await expect(page.getByTestId("host-file-manager-panel")).toBeVisible();
  });

  test("returning to an SSH directory lists files added while it was closed", async ({ page }) => {
    const api = await twE2e(page);
    const panel = page.getByTestId("host-file-manager-panel");
    await panel.locator('.local-fs-contents-item[data-path="/home/e2e/logs"]').dblclick();
    await expect(panel.getByTestId("local-fs-path-breadcrumb")).toContainText("logs");

    await api.seedRemotePath("/home/e2e/added-later.txt");
    await expect(panel.locator('.local-fs-contents-item[data-path="/home/e2e/added-later.txt"]')).toHaveCount(0);

    await panel.getByRole("button", { name: "Back" }).click();
    await expect(panel.locator('.local-fs-contents-item[data-path="/home/e2e/added-later.txt"]')).toBeVisible();
  });

  test("a local folder can be added to the desktop and opened from its shortcut", async ({ page }) => {
    const api = await twE2e(page);
    await api.openHome();
    await api.openLocalDesktopFiles();
    const panel = page.getByTestId("host-file-manager-panel");
    await panel.locator('[data-path="/tmp/e2e-file.txt"]').click({ button: "right" });
    await expect(page.getByRole("menuitem", { name: "Add to Desktop" })).toHaveCount(0);
    await page.keyboard.press("Escape");

    await panel.locator('.local-fs-row[data-path="/tmp/e2e-dir"]').click({ button: "right" });
    await page.getByRole("menuitem", { name: "Add to Desktop" }).click();
    await page.getByTestId("host-file-manager-close").click();

    const shortcut = page.getByTestId("desktop-shortcut").filter({ hasText: "e2e-dir" });
    await expect(shortcut).toBeVisible();
    await shortcut.click();
    await expect(page.getByTestId("host-file-manager-panel")).toBeVisible();
    await expect(page.getByTestId("local-fs-path-breadcrumb")).toContainText("e2e-dir");
  });
});
