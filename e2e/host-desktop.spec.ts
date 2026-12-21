import { expect, test, type Locator, type Page } from "@playwright/test";
import { clickMarkWiselyMenuControl, gotoApp, twE2e } from "./tw-e2e";

async function expectMaximizedDesktopAppToFillWindow(page: Page, app: Locator) {
  await expect(app).toHaveAttribute("data-maximized", "true");
  await expect(page.locator(".sidebar-shell")).toBeHidden();
  await expect(page.locator(".host-stats-statusbar")).toBeHidden();

  const bounds = await app.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const shell = document.querySelector<HTMLElement>(".app-shell")!.getBoundingClientRect();
    const titlebar = document.querySelector<HTMLElement>(".chrome-titlebar")!.getBoundingClientRect();
    return {
      left: Math.round(rect.left - shell.left),
      top: Math.round(rect.top - titlebar.bottom),
      width: Math.round(rect.width - shell.width),
      bottom: Math.round(window.innerHeight - rect.bottom),
    };
  });

  expect(bounds.left).toBe(0);
  expect(bounds.width).toBe(0);
  expect(Math.abs(bounds.top)).toBeLessThanOrEqual(2);
  expect(Math.abs(bounds.bottom)).toBeLessThanOrEqual(2);
}

test.describe("Host desktop mode", () => {
  test("FileWisely is the only file app in the dock and opens its unified welcome page", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();

    const dock = page.getByTestId("host-desktop-dock");
    await expect(dock.getByTestId("dock-app-filewisely")).toBeVisible();
    await expect(dock.getByTestId("dock-app-markwisely")).toHaveCount(0);
    await expect(dock.getByTestId("dock-app-editorwisely")).toHaveCount(0);
    await dock.getByTestId("dock-app-filewisely").click();
    await expect(page.getByTestId("filewisely-welcome")).toBeVisible();
    await expect(page.getByTestId("markwisely-home")).toBeVisible();
    await expect(page.getByTestId("filewisely-open-text")).toHaveCount(0);
    await expect(page.getByTestId("markwisely-open-document")).toHaveText(/Open file/);
    await expect(page.getByTestId("markwisely-new-document")).toBeVisible();
    await page.getByTestId("markwisely-new-document").click();
    await page.getByTestId("markwisely-use-folder").click();
    await page.getByTestId("markwisely-file-name").fill("unified-note.md");
    await page.getByTestId("markwisely-create-submit").click();
    await expect(page.getByTestId("markwisely-editor-view")).toBeVisible();
    await expect(page.getByTestId("editorwisely-window").getByTestId("desktop-app-window-title")).toHaveCount(0);
  });

  test("FileWisely opens one unified workspace from the desktop file editor icon", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.seedRemotePath("/home/e2e/guide.txt");
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("desktop-icon-filewisely").click();

    await expect(page.locator(".filewisely-window")).toBeVisible();
    await expect(page.getByTestId("editorwisely-window").getByTestId("desktop-app-window-title")).toHaveCount(0);
    await expect(page.getByTestId("editorwisely-tree")).toBeVisible();
    await expect(page.getByTestId("markwisely-window")).toHaveCount(0);

    await api.openEditorWiselyDocument("/home/e2e/guide.txt");
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
    const fileTabs = page.getByTestId("filewisely-document-tabs");
    await expect(fileTabs.getByRole("tab")).toContainText("guide.txt");
    const activeFile = page.getByTestId("editorwisely-tree-file").filter({ hasText: "guide.txt" });
    await expect(activeFile).toHaveClass(/is-active/);
    await page.getByTestId("editorwisely-tree-toggle").click();
    await expect(page.getByTestId("editorwisely-tree")).toHaveCount(0);
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
    await page.getByTestId("editorwisely-tree-toggle").click();
    await expect(page.getByTestId("editorwisely-tree")).toBeVisible();
    await expect(page.getByTestId("editorwisely-tree-file").filter({ hasText: "guide.txt" })).toHaveClass(/is-active/);
    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "guide.md" }).click();
    await expect(page.getByTestId("markwisely-editor-view")).toBeVisible();
    await expect(fileTabs.getByRole("tab")).toHaveCount(2);
    await fileTabs.getByRole("tab").filter({ hasText: "guide.txt" }).click();
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
    await fileTabs.getByRole("tab").filter({ hasText: "guide.md" }).click();
    await expect(page.getByTestId("markwisely-editor-view")).toBeVisible();
    await fileTabs.locator(".editorwisely-tab").filter({ hasText: "guide.md" }).getByRole("button").last().click();
    await expect(fileTabs.getByRole("tab")).toHaveCount(1);
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
  });

  test("FileWisely opens Markdown in the MarkWisely editor inside its workspace", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("desktop-icon-filewisely").click();

    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "guide.md" }).click();
    await expect(page.getByTestId("markwisely-editor-view")).toBeVisible();
    await expect(page.getByTestId("editorwisely-window")).toHaveCount(1);
    await expect(page.getByTestId("markwisely-panel")).toBeVisible();
  });

  test("FileWisely previews PDF and image files without hiding the directory tree", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.seedRemotePath("/home/e2e/manual.pdf");
    await api.seedRemotePath("/home/e2e/photo.png");
    await api.seedRemotePath("/home/e2e/broken.pdf");
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("desktop-icon-filewisely").click();

    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "manual.pdf" }).click();
    await expect(page.getByTestId("filewisely-native-pdf")).toBeVisible();
    await expect(page.getByTestId("editorwisely-tree")).toBeVisible();
    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "photo.png" }).click();
    await expect(page.getByTestId("filewisely-image-preview")).toBeVisible();
    await expect(page.locator(".preview-dock")).toHaveCount(0);
    await expect(page.getByTestId("editorwisely-tree")).toBeVisible();
    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "broken.pdf" }).click();
    await expect(page.getByRole("alert")).toContainText("Mock preview load failed");
    await expect(page.getByTestId("editorwisely-tree")).toBeVisible();
  });

  test("FileWisely keeps a PDF preview and its tab beside an open text file", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.seedRemotePath("/home/e2e/guide.txt");
    await api.seedRemotePath("/home/e2e/manual.pdf");
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("desktop-icon-filewisely").click();

    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "guide.txt" }).click();
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "manual.pdf" }).click();

    const tabs = page.getByTestId("filewisely-document-tabs");
    await expect(page.getByTestId("filewisely-native-pdf")).toBeVisible();
    await expect(tabs.getByRole("tab", { name: "manual.pdf" })).toHaveAttribute("aria-selected", "true");
    await tabs.getByRole("tab", { name: "guide.txt" }).click();
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
    await expect(page.getByTestId("filewisely-native-pdf")).toHaveCount(0);
    await tabs.getByRole("button", { name: "Close manual.pdf" }).click();
    await expect(tabs.getByRole("tab", { name: "manual.pdf" })).toHaveCount(0);
    await expect(tabs.getByRole("tab", { name: "guide.txt" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
  });

  test("FileWisely preview on one SSH desktop stays off the other desktop", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.seedRemotePath("/home/e2e/bundle.zip");
    // Unknown suffixes under 2 MiB are opened as text; keep .deb clearly unsupported.
    await api.seedRemotePath("/home/e2e/package.deb", 3 * 1024 * 1024);
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await expect(page.getByTestId("filewisely-welcome")).toBeVisible();

    await api.openSecondSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await expect(page.getByTestId("filewisely-welcome")).toBeVisible();

    await api.setActiveTab("e2e-ssh-session-1");
    await expect(page.getByTestId("filewisely-workspace")).toBeVisible();
    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "bundle.zip" }).click();
    const zipRow = page.getByTestId("editorwisely-tree-file").filter({ hasText: "bundle.zip" });
    await expect(zipRow).toHaveClass(/is-active/);
    await expect(page.locator(".filewisely-content")).toHaveAttribute("data-file-kind", "preview");
    await expect(page.getByText("Waiting for preview data…")).toHaveCount(0);
    await expect(page.getByText("This file type cannot be previewed.")).toHaveCount(0);

    await api.setActiveTab("e2e-ssh-session-2");
    await expect(page.getByTestId("filewisely-welcome")).toBeVisible();
    await expect(page.getByTestId("editorwisely-tree-file").filter({ hasText: "bundle.zip" })).not.toHaveClass(/is-active/);
    await expect(page.getByText("Waiting for preview data…")).toHaveCount(0);
    await expect(page.getByText("This file type cannot be previewed.")).toHaveCount(0);
    await expect(page.locator(".filewisely-content")).not.toHaveAttribute("data-file-kind", "preview");

    await api.setActiveTab("e2e-ssh-session-1");
    await expect(zipRow).toHaveClass(/is-active/);
    await expect(page.locator(".filewisely-content")).toHaveAttribute("data-file-kind", "preview");
    await expect(page.getByText("Waiting for preview data…")).toHaveCount(0);

    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "package.deb" }).click();
    await expect(page.getByText("This file type cannot be previewed.")).toBeVisible();
    await api.setActiveTab("e2e-ssh-session-2");
    await expect(page.getByTestId("filewisely-welcome")).toBeVisible();
    await expect(page.getByText("This file type cannot be previewed.")).toHaveCount(0);
    await expect(page.getByText("Waiting for preview data…")).toHaveCount(0);
  });

  test("FileWisely shows an immediate too-large alert for oversized archives", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.seedRemotePath("/home/e2e/huge.tar.gz", 23 * 1024 * 1024 * 1024);
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await expect(page.getByTestId("filewisely-welcome")).toBeVisible();

    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "huge.tar.gz" }).click();
    await expect(page.locator(".filewisely-content")).toHaveAttribute("data-file-kind", "preview");
    await expect(page.getByTestId("filewisely-welcome")).toHaveCount(0);
    await expect(page.getByRole("alert")).toContainText(/too large|过大/, { timeout: 5_000 });
    await expect(page.getByText("Waiting for preview data…")).toHaveCount(0);
  });

  test("FileWisely opens remote tar.gz without stuck waiting and reactivates the tab", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.seedRemotePath("/home/e2e/dataset.tar.gz");
    await api.seedRemotePath("/home/e2e/guide.txt");
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await expect(page.getByTestId("filewisely-welcome")).toBeVisible();

    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "dataset.tar.gz" }).click();
    await expect(page.locator(".filewisely-content")).toHaveAttribute("data-file-kind", "preview");
    await expect(page.getByText("Waiting for preview data…")).toHaveCount(0);
    await expect(page.getByTestId("preview-ofv")).toBeVisible({ timeout: 10_000 });

    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "guide.txt" }).click();
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible({ timeout: 10_000 });

    await page.getByTestId("filewisely-document-tabs").getByRole("tab", { name: /dataset\.tar\.gz/ }).click();
    await expect(page.locator(".filewisely-content")).toHaveAttribute("data-file-kind", "preview");
    await expect(page.getByText("Waiting for preview data…")).toHaveCount(0);
    await expect(page.getByTestId("preview-ofv")).toBeVisible({ timeout: 10_000 });
  });

  test("FileWisely keeps an image preview and its tab beside an open text file", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.seedRemotePath("/home/e2e/guide.txt");
    await api.seedRemotePath("/home/e2e/photo.png");
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("desktop-icon-filewisely").click();

    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "guide.txt" }).click();
    await page.getByTestId("editorwisely-tree-file").filter({ hasText: "photo.png" }).click();

    const tabs = page.getByTestId("filewisely-document-tabs");
    await expect(page.getByTestId("filewisely-image-preview")).toBeVisible();
    await expect(tabs.getByRole("tab", { name: "photo.png" })).toHaveAttribute("aria-selected", "true");
    await tabs.getByRole("tab", { name: "guide.txt" }).click();
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
    await tabs.getByRole("button", { name: "Close photo.png" }).click();
    await expect(tabs.getByRole("tab", { name: "guide.txt" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
  });

  test("FileWisely desktop icon stays fully visible above the dock in a short window", async ({ page }) => {
    await gotoApp(page);
    await page.setViewportSize({ width: 1280, height: 680 });
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();

    const icon = page.getByTestId("desktop-icon-filewisely").locator(".host-desktop-glyph");
    const dock = page.getByTestId("host-desktop-dock");
    await expect(icon).toBeVisible();
    const bounds = await page.evaluate(() => {
      const iconRect = document.querySelector<HTMLElement>('[data-testid="desktop-icon-filewisely"] .host-desktop-glyph')!.getBoundingClientRect();
      const dockRect = document.querySelector<HTMLElement>('[data-testid="host-desktop-dock"]')!.getBoundingClientRect();
      const stageRect = document.querySelector<HTMLElement>(".host-desktop-stage")!.getBoundingClientRect();
      return { iconLeft: iconRect.left, iconBottom: iconRect.bottom, dockTop: dockRect.top, stageBottom: stageRect.bottom };
    });
    expect(bounds.iconBottom).toBeLessThanOrEqual(bounds.dockTop);
    expect(bounds.iconLeft).toBeGreaterThanOrEqual(0);
    await icon.click();
    await expect(page.getByTestId("editorwisely-window")).toBeVisible();
  });

  test("EditorWisely opens and saves text from the active SSH host", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await api.openEditorWiselyDocument("/home/e2e/guide.txt");
    await expect(page.getByTestId("editorwisely-editor")).toBeVisible();
    await page.getByTestId("editorwisely-editor").locator(".cm-content").click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("updated remote text");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.poll(async () => (await api.getLastRemoteBytesWrite())?.path).toBe("/home/e2e/guide.txt");
    await expect(page.getByTestId("dock-app-filewisely")).toBeVisible();
  });

  test("MarkWisely opens from the Desktop Dock", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();

    const launchButton = page.getByTestId("dock-app-filewisely");
    await expect(launchButton).toBeVisible();
    await launchButton.click();
    await expect(launchButton).toHaveAttribute("data-state", "open");
    await expect(page.getByTestId("markwisely-panel")).toBeVisible();
    await expect(page.getByTestId("markwisely-new-document")).toBeVisible();
    await expect(page.getByTestId("markwisely-open-document")).toBeVisible();
    expect(await page.getByTestId("markwisely-brand-icon").locator("svg").count()).toBe(1);
    expect(await page.getByTestId("markwisely-new-document").locator("svg").count()).toBe(1);
    expect(await page.getByTestId("markwisely-open-document").locator("svg").count()).toBe(1);
    await expect(launchButton.locator(".host-desktop-glyph")).toHaveCSS(
      "background-image",
      /linear-gradient/,
    );

    await page.getByTestId("markwisely-new-document").click();
    const newFolderDialog = page.getByRole("dialog", { name: "Choose folder" });
    await expect(newFolderDialog).toBeVisible();
    const assertCenteredPickerTitle = async (dialog: typeof newFolderDialog) => {
      const header = dialog.locator(".markwisely-picker-head");
      const title = header.locator("strong");
      const headerBox = await header.boundingBox();
      const titleBox = await title.boundingBox();
      expect(headerBox?.height ?? Infinity).toBeLessThanOrEqual(40);
      expect(Math.abs((titleBox?.x ?? 0) + (titleBox?.width ?? 0) / 2 - ((headerBox?.x ?? 0) + (headerBox?.width ?? 0) / 2))).toBeLessThanOrEqual(1);
    };
    await assertCenteredPickerTitle(newFolderDialog);
    await expect(page.getByTestId("markwisely-home")).toBeVisible();
    await expect(newFolderDialog.locator(".local-fs-toolbar")).toBeVisible();
    await expect(newFolderDialog.getByTestId("local-fs-path-breadcrumb")).toBeVisible();
    await expect(newFolderDialog.locator(".local-fs-list-header")).toBeVisible();
    await expect(newFolderDialog.getByTestId("markwisely-folder-entry").first().locator("svg.local-fs-entry-icon.is-folder")).toBeVisible();
    const cancelFolderButton = newFolderDialog.getByRole("button", { name: "Cancel" });
    await expect(cancelFolderButton).toHaveAttribute("title", "Cancel");
    await expect(cancelFolderButton.locator("svg.lucide-x")).toBeVisible();
    await expect(cancelFolderButton).toHaveText("");
    const useFolderButton = newFolderDialog.getByRole("button", { name: "Use this folder" });
    await expect(newFolderDialog.locator(".markwisely-picker-head").getByTestId("markwisely-use-folder")).toHaveCount(0);
    await expect(newFolderDialog.locator(".local-fs-tool-group").getByTestId("markwisely-use-folder")).toHaveCount(0);
    await expect(useFolderButton).toBeVisible();
    expect(await useFolderButton.evaluate((button) => button.previousElementSibling?.classList.contains("local-fs-address-bar"))).toBe(true);
    await expect(useFolderButton).toHaveAttribute("title", "Use this folder");
    await expect(useFolderButton.locator("svg.lucide-folder-check")).toBeVisible();
    await expect(useFolderButton).toHaveText("");
    await newFolderDialog.getByTestId("markwisely-folder-entry").filter({ hasText: "logs" }).click();
    await newFolderDialog.getByTestId("local-fs-crumb-e2e").click();
    await expect(newFolderDialog.getByTestId("local-fs-crumb-e2e")).toHaveAttribute("title", "/home/e2e");
    await newFolderDialog.getByTestId("markwisely-folder-entry").filter({ hasText: "logs" }).click();
    await expect(newFolderDialog.getByTestId("local-fs-crumb-logs")).toHaveAttribute("title", "/home/e2e/logs");
    await newFolderDialog.getByRole("button", { name: "Use this folder" }).click();
    await expect(page.getByTestId("markwisely-create-view")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Folder" })).toHaveValue("/home/e2e/logs");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByTestId("markwisely-home")).toBeVisible();

    await page.getByTestId("markwisely-new-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByTestId("markwisely-home")).toBeVisible();

    await page.getByTestId("markwisely-open-document").click();
    const chooseOpenFolderDialog = page.getByRole("dialog", { name: "Choose folder" });
    await expect(chooseOpenFolderDialog).toBeVisible();
    await chooseOpenFolderDialog.getByTestId("markwisely-folder-entry").filter({ hasText: "logs" }).click();
    await chooseOpenFolderDialog.getByRole("button", { name: "Use this folder" }).click();
    const openDialog = page.getByRole("dialog", { name: "Open file" });
    expect(await openDialog.count()).toBe(1);
    await assertCenteredPickerTitle(openDialog);
    await expect(openDialog.getByTestId("local-fs-crumb-logs")).toHaveAttribute("title", "/home/e2e/logs");
    await expect(page.getByTestId("markwisely-home")).toBeVisible();
    await expect(openDialog).toHaveAttribute("aria-modal", "true");
    await openDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(openDialog).toHaveCount(0);
  });

  test("MarkWisely creates, edits, saves, and reopens a remote Markdown file", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    const panel = page.getByTestId("markwisely-panel");
    await page.getByTestId("markwisely-new-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await expect(page.getByTestId("markwisely-create-view")).toBeVisible();
    await expect(panel.getByRole("textbox", { name: /Folder|文件夹/i })).toHaveValue("/home/e2e");
    await page.getByTestId("markwisely-file-name").fill("draft.md");
    await page.getByTestId("markwisely-create-submit").click();
    await expect(panel.locator(".vditor-ir")).toBeVisible({ timeout: 30_000 });
    await expect(panel.locator(".markwisely-editor .vditor-toolbar")).toBeHidden();
    const headerActions = panel.getByTestId("markwisely-window-header-tools");
    const headerMenuTrigger = headerActions.getByTestId("markwisely-document-actions");
    await expect(headerMenuTrigger).toBeVisible();
    await expect(headerActions.getByTestId("markwisely-sidebar-toggle")).toHaveCount(0);
    await expect(headerActions.getByTestId("markwisely-view-mode-toggle")).toBeVisible();
    await expect(page.getByTestId("editorwisely-tree")).toBeVisible();
    await expect(panel.getByTestId("markwisely-save-status")).toBeHidden();
    await headerMenuTrigger.click();
    const headerMenu = panel.getByTestId("markwisely-action-menu");
    await expect(headerMenu.getByTestId("markwisely-outline-toggle")).toHaveCount(0);
    await expect(panel.getByTestId("markwisely-outline-toggle")).toBeVisible();
    await expect(headerMenu.getByTestId("markwisely-preferences-toggle")).toHaveCount(0);
    await headerMenuTrigger.click();
    await page.setViewportSize({ width: 720, height: 680 });
    const fileWindow = page.getByTestId("editorwisely-window");
    const narrowHeader = await fileWindow.locator(".desktop-app-window-head").evaluate((header) => {
      const title = header.querySelector<HTMLElement>(".desktop-app-window-title")?.getBoundingClientRect();
      const leading = header.querySelector<HTMLElement>(".desktop-app-window-leading")?.getBoundingClientRect();
      const actions = header.querySelector<HTMLElement>(".desktop-app-window-actions")?.getBoundingClientRect();
      const controls = [...header.querySelectorAll<HTMLElement>(".desktop-app-window-actions button")].map((button) => button.getBoundingClientRect());
      return {
        titleOverlapsLeading: !!title && !!leading && title.left < leading.right && title.right > leading.left,
        titleOverlapsActions: !!title && !!actions && title.left < actions.right && title.right > actions.left,
        controlRowSpread: controls.length ? Math.max(...controls.map((box) => box.top + box.height / 2)) - Math.min(...controls.map((box) => box.top + box.height / 2)) : 0,
      };
    });
    expect(narrowHeader.titleOverlapsLeading, "FileWisely title should not cover the app icon at narrow widths").toBe(false);
    expect(narrowHeader.titleOverlapsActions, "FileWisely title should not cover window controls at narrow widths").toBe(false);
    expect(narrowHeader.controlRowSpread).toBeLessThan(4);
    await page.setViewportSize({ width: 1280, height: 800 });
    const canvasColors = await panel.locator(".markwisely-editor .vditor-ir").evaluate((surface) => ({
      surface: getComputedStyle(surface).backgroundColor,
      page: getComputedStyle(surface.querySelector(".vditor-reset")!).backgroundColor,
    }));
    expect(canvasColors.surface).toBe(canvasColors.page);
    await expect(panel.locator(".markwisely-sidebar")).toHaveCount(0);
    const activeUnifiedTab = fileWindow.getByTestId("filewisely-document-tabs").getByRole("tab", { selected: true });
    await expect(activeUnifiedTab).toContainText("draft.md");
    expect(await panel.getByTestId("markwisely-save").count()).toBe(0);
    const floatingFilenameBox = await activeUnifiedTab.boundingBox();
    const floatingChromeBox = await fileWindow.locator(".desktop-app-window-head").boundingBox();
    const floatingWorkspaceBox = await fileWindow.locator(".filewisely-workspace").boundingBox();
    expect(floatingFilenameBox && floatingChromeBox ? floatingFilenameBox.y : -1).toBeGreaterThanOrEqual(floatingChromeBox?.y ?? 0);
    expect(floatingFilenameBox && floatingChromeBox ? floatingFilenameBox.y + floatingFilenameBox.height : Infinity).toBeLessThanOrEqual((floatingChromeBox?.y ?? 0) + (floatingChromeBox?.height ?? 0) + 1);
    expect(floatingFilenameBox && floatingWorkspaceBox ? Math.abs(floatingFilenameBox.y + floatingFilenameBox.height - floatingWorkspaceBox.y) : Infinity).toBeLessThanOrEqual(2);

    const editor = panel.locator('.vditor-ir [contenteditable="true"]').first();
    await editor.click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("Saved from MarkWisely");
    await page.keyboard.press("ControlOrMeta+S");
    const saveStatus = panel.getByTestId("markwisely-save-status");
    await expect(saveStatus).toContainText(/Saved|已保存/, { timeout: 10_000 });
    const statistics = panel.getByTestId("markwisely-statistics");
    await expect(statistics).toBeVisible();
    const statusBox = await saveStatus.boundingBox();
    const statisticsBox = await statistics.boundingBox();
    const editorViewBox = await panel.locator(".markwisely-editor-view").boundingBox();
    expect(statusBox && editorViewBox ? statusBox.x + statusBox.width : 0).toBeGreaterThan(editorViewBox ? editorViewBox.x + editorViewBox.width - 180 : Infinity);
    expect(statusBox && editorViewBox ? statusBox.y + statusBox.height : 0).toBeGreaterThan(editorViewBox ? editorViewBox.y + editorViewBox.height - 80 : Infinity);
    expect(statusBox && statisticsBox ? statusBox.y + statusBox.height : 0).toBeLessThanOrEqual(statisticsBox?.y ?? -1);
    await expect(saveStatus).toBeHidden({ timeout: 3000 });
    const paragraph = editor.locator("p").filter({ hasText: "Saved from MarkWisely" }).first();
    await paragraph.evaluate((element) => {
      const range = window.document.createRange();
      range.selectNodeContents(element);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    });
    await paragraph.dispatchEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 180, clientY: 160 });
    await expect(panel.getByTestId("markwisely-format-context-menu")).toBeVisible();
    const formatMenu = panel.getByTestId("markwisely-format-context-menu");
    const editorWidths = await panel.evaluate((root) => {
      const canvas = root.querySelector<HTMLElement>(".vditor-ir");
      const page = root.querySelector<HTMLElement>(".vditor-ir .vditor-reset");
      const paragraph = page?.querySelector<HTMLElement>("p");
      const headerButtons = [...root.querySelectorAll<HTMLElement>(".desktop-app-window-actions button")]
        .map((button) => button.getBoundingClientRect());
      return {
        canvas: canvas?.getBoundingClientRect().width ?? 0,
        page: page?.getBoundingClientRect().width ?? 0,
        paragraph: paragraph?.getBoundingClientRect().width ?? 0,
        headerCenterYSpread: headerButtons.length ? Math.max(...headerButtons.map((box) => box.top + box.height / 2)) - Math.min(...headerButtons.map((box) => box.top + box.height / 2)) : 0,
      };
    });
    expect(editorWidths.page / editorWidths.canvas, `editor page ${editorWidths.page}px / canvas ${editorWidths.canvas}px`).toBeGreaterThanOrEqual(0.78);
    expect(editorWidths.paragraph / editorWidths.page, `paragraph ${editorWidths.paragraph}px / page ${editorWidths.page}px`).toBeGreaterThanOrEqual(0.65);
    expect(editorWidths.headerCenterYSpread, "window controls and MarkWisely actions should share one header row").toBeLessThan(4);
    for (const command of ["Table", "Link", "Task list", "Horizontal rule", "Heading 4", "Heading 5", "Heading 6", "Undo", "Redo"]) {
      await expect(formatMenu.getByRole("menuitem", { name: command })).toBeVisible();
    }
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("Saved from MarkWisely");
    await formatMenu.getByRole("menuitem", { name: "Bold" }).click();
    await expect(editor.locator("strong").filter({ hasText: "Saved from MarkWisely" })).toHaveCount(1, { timeout: 3000 });
    await paragraph.dispatchEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 180, clientY: 160 });
    await panel.getByTestId("markwisely-format-context-menu").getByRole("menuitem", { name: "Insert table" }).click();
    await clickMarkWiselyMenuControl(page, "markwisely-view-mode-toggle");
    await expect(panel.getByTestId("markwisely-compatibility-source")).toHaveValue(/\| col1 \| col2 \| col3 \|[\s\S]*\*\*Saved from MarkWisely\*\*/, { timeout: 3000 });
    await clickMarkWiselyMenuControl(page, "markwisely-view-mode-toggle");
    await expect(panel.locator(".vditor-ir")).toBeVisible();
    await editor.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" shortcut-save");
    await page.keyboard.press("ControlOrMeta+S");
    await expect.poll(async () => (await api.getLastPreviewSave())?.content ?? "").toContain("shortcut-save");
    await page.keyboard.press("ControlOrMeta+O");
    const shortcutOpenDialog = page.getByRole("dialog", { name: "Open Markdown file" });
    await expect(shortcutOpenDialog).toBeVisible();
    await shortcutOpenDialog.getByRole("button", { name: "Cancel" }).click();
    await expect.poll(async () => (await api.getLastPreviewSave())?.content ?? "").toContain("Saved from MarkWisely");

    await page.getByTestId("editorwisely-maximize").click();
    const appChrome = page.getByTestId("desktop-maximized-app-controls");
    await expect(appChrome).toBeVisible();
    await expect(appChrome.locator(".desktop-app-window-head")).toHaveAttribute("data-tauri-drag-region", "");
    const maximizedTab = appChrome.getByTestId("filewisely-document-tabs").getByRole("tab", { selected: true });
    await expect(maximizedTab).toContainText("draft.md");
    await expect(maximizedTab).toBeVisible();
    await appChrome.getByTestId("editorwisely-maximize").click();
    await expect(page.getByTestId("editorwisely-window")).toHaveAttribute("data-maximized", "false");
    await expect.poll(async () => {
      return (await paragraph.boundingBox())?.width ?? 0;
    }).toBeGreaterThan(240);

    await expect(panel.getByRole("button", { name: /All files|全部文件/i })).toHaveCount(0);
    await page.getByTestId("editorwisely-close").click();
    const dockApp = page.getByTestId("dock-app-filewisely");
    await expect(page.getByTestId("editorwisely-window")).toHaveCount(0);
    await dockApp.click();
    await expect(page.getByTestId("markwisely-editor-view")).toBeVisible();
    await expect(panel.locator(".vditor-ir")).toContainText("Saved from MarkWisely", { timeout: 30_000 });
  });

  test("Hosts MarkWisely imports into a new remote Markdown document", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.setPandocFormats(["docx"], ["html"]);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await page.getByTestId("markwisely-new-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-name").fill("source.md");
    await page.getByTestId("markwisely-create-submit").click();
    const panel = page.getByTestId("markwisely-panel");
    await expect(panel.locator(".vditor-ir")).toBeVisible({ timeout: 30_000 });

    await api.setNextDialogOpenResult("/tmp/remote-import.docx");
    await page.getByTestId("markwisely-document-actions").click();
    await page.getByTestId("markwisely-import-document").click();
    await expect.poll(() => api.getLastPandocImport(), { timeout: 5_000 }).not.toBeNull();
    await expect(page.getByTestId("markwisely-create-view")).toBeVisible();
    await expect(panel.getByRole("textbox", { name: /Folder|文件夹/i })).toHaveValue("/home/e2e");
    await expect(page.getByTestId("markwisely-file-name")).toHaveValue("remote-import.md");
    await page.getByTestId("markwisely-create-submit").click();
    await expect(page.getByTestId("filewisely-document-tabs").getByRole("tab", { selected: true })).toContainText("remote-import.md");
    await expect.poll(async () => (await api.getLastPreviewSave())?.content ?? "").toContain("Imported from Word");
  });

  test("MarkWisely pastes clipboard images into a remote sibling images folder", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await page.getByTestId("markwisely-new-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-name").fill("clipboard-remote.md");
    await page.getByTestId("markwisely-create-submit").click();
    const editor = page.locator('.markwisely-editor .vditor-ir .vditor-reset[contenteditable="true"]');
    await expect(editor).toBeVisible({ timeout: 30_000 });
    await editor.evaluate((element) => {
      const clipboardData = new DataTransfer();
      clipboardData.items.add(new File([new Uint8Array([137, 80, 78, 71])], "remote diagram.png", { type: "image/png" }));
      element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    });
    await expect.poll(() => api.getLastRemoteBytesWrite()).toMatchObject({ path: "/home/e2e/images/remote diagram.png" });
    await page.keyboard.press("ControlOrMeta+S");
    await expect.poll(async () => (await api.getLastPreviewSave())?.content ?? "").toContain("![remote diagram.png](images/remote%20diagram.png)");
  });

  test("MarkWisely uses the wide writing canvas for long Chinese list text", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    const panel = page.getByTestId("markwisely-panel");
    await page.getByTestId("markwisely-new-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-name").fill("wide-canvas.md");
    await page.getByTestId("markwisely-create-submit").click();
    const editor = panel.locator('.vditor-ir [contenteditable="true"]').first();
    await expect(editor).toBeVisible({ timeout: 30_000 });
    const longText = "字幕你是谁你是你是谁你是你是谁你是你是谁你是你是谁你是你是谁你是你是谁你是你是谁你是";
    await editor.click();
    await page.keyboard.type("- ");
    await page.keyboard.type(longText);
    const layout = await editor.evaluate((root) => {
      const textNode = root.querySelector("li p")?.firstChild ?? root.querySelector("li")?.firstChild;
      const range = document.createRange();
      if (textNode) range.selectNodeContents(textNode);
      const lineTops = [...range.getClientRects()].map((rect) => Math.round(rect.top));
      const uniqueLines = new Set(lineTops);
      const page = root as HTMLElement;
      const pageWidth = page.getBoundingClientRect().width;
      const textWidth = page.querySelector("p")?.getBoundingClientRect().width ?? 0;
      return { lines: uniqueLines.size, pageWidth, textWidth };
    });
    expect(layout.textWidth / layout.pageWidth, `text ${layout.textWidth}px / page ${layout.pageWidth}px`).toBeGreaterThanOrEqual(0.65);
    expect(layout.lines, `long Chinese list wrapped into ${layout.lines} rendered lines`).toBeLessThanOrEqual(2);
  });

  test("MarkWisely keeps multiple remote documents open in tabs", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    const panel = page.getByTestId("markwisely-panel");
    await page.getByTestId("markwisely-new-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-name").fill("first.md");
    await page.getByTestId("markwisely-create-submit").click();
    await expect(panel.locator(".vditor-ir")).toBeVisible({ timeout: 30_000 });

    await panel.getByTestId("markwisely-document-actions").click();
    await panel.getByRole("menuitem", { name: "Open Markdown" }).click();
    const openDialog = page.getByRole("dialog", { name: "Open Markdown file" });
    await expect(openDialog).toBeVisible();
    await openDialog.getByTestId("markwisely-file-entry").filter({ hasText: "guide.md" }).click();

    const fileWindow = page.getByTestId("editorwisely-window");
    const tabs = page.getByTestId("filewisely-document-tabs").getByRole("tab");
    await expect(tabs).toHaveCount(2);
    const tabStrip = page.getByTestId("filewisely-document-tabs");
    await expect(tabStrip).toBeVisible();
    await expect(fileWindow.locator(".desktop-app-window-centered-title")).toBeHidden();
    await expect.poll(() => tabStrip.evaluate((element) => {
      const header = element.closest<HTMLElement>(".desktop-app-window-head");
      if (!header) return false;
      const tabRect = element.getBoundingClientRect();
      const headerRect = header.getBoundingClientRect();
      const workspace = element.closest(".desktop-app-window")?.querySelector<HTMLElement>(".filewisely-workspace");
      const active = element.querySelector<HTMLElement>(".editorwisely-tab.active");
      const activeBox = active?.getBoundingClientRect();
      const workspaceBox = workspace?.getBoundingClientRect();
      const inside = tabRect.top >= headerRect.top - 1 && tabRect.bottom <= headerRect.bottom + 1;
      const meets = !!activeBox && !!workspaceBox && Math.abs(activeBox.bottom - workspaceBox.top) <= 2;
      return inside && meets;
    })).toBe(true);
    const wideHeaderLayout = await tabStrip.evaluate((element) => {
      const header = element.closest<HTMLElement>(".desktop-app-window-head");
      const actions = header?.querySelector<HTMLElement>(".desktop-app-window-actions");
      const workspace = element.closest(".desktop-app-window")?.querySelector<HTMLElement>(".filewisely-workspace");
      const active = element.querySelector<HTMLElement>(".editorwisely-tab.active");
      const strip = element.getBoundingClientRect();
      const headerBox = header?.getBoundingClientRect();
      const actionsBox = actions?.getBoundingClientRect();
      const workspaceBox = workspace?.getBoundingClientRect();
      const activeBox = active?.getBoundingClientRect();
      return {
        inTitleBand: !!headerBox && strip.top >= headerBox.top - 1 && strip.bottom <= headerBox.bottom + 1,
        tabsBeforeActions: !!actionsBox && strip.right <= actionsBox.left + 1,
        activeMeetsContent: !!activeBox && !!workspaceBox && Math.abs(activeBox.bottom - workspaceBox.top) <= 2,
      };
    });
    expect(wideHeaderLayout).toEqual({ inTitleBand: true, tabsBeforeActions: true, activeMeetsContent: true });
    await expect(tabs.filter({ hasText: "guide.md" })).toHaveAttribute("aria-selected", "true");
    await tabs.filter({ hasText: "first.md" }).click();
    await expect(tabs.filter({ hasText: "first.md" })).toHaveAttribute("aria-selected", "true");
    await page.getByTestId("editorwisely-maximize").click();
    await expectMaximizedDesktopAppToFillWindow(page, fileWindow);
    await expect(tabStrip).toBeVisible();
    await page.getByTestId("desktop-maximized-app-controls").getByTestId("editorwisely-maximize").click();
    await expect(fileWindow).toHaveAttribute("data-maximized", "false");
    const eastResize = page.getByTestId("desktop-window-resize-e");
    const eastBox = await eastResize.boundingBox();
    expect(eastBox).toBeTruthy();
    await page.mouse.move(eastBox!.x + eastBox!.width / 2, eastBox!.y + eastBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(eastBox!.x + eastBox!.width / 2 - 300, eastBox!.y + eastBox!.height / 2);
    await page.mouse.up();
    await expect.poll(async () => (await panel.boundingBox())?.width ?? Infinity).toBeLessThan(900);
    await expect(tabs.filter({ hasText: "first.md" })).toHaveAttribute("aria-selected", "true");
    const narrowHeaderLayout = await tabStrip.evaluate((element) => {
      const header = element.closest<HTMLElement>(".desktop-app-window-head");
      const actions = header?.querySelector<HTMLElement>(".desktop-app-window-actions");
      const workspace = element.closest(".desktop-app-window")?.querySelector<HTMLElement>(".filewisely-workspace");
      const active = element.querySelector<HTMLElement>(".editorwisely-tab.active");
      const strip = element.getBoundingClientRect();
      const headerBox = header?.getBoundingClientRect();
      const actionsBox = actions?.getBoundingClientRect();
      const workspaceBox = workspace?.getBoundingClientRect();
      const activeBox = active?.getBoundingClientRect();
      return {
        inTitleBand: !!headerBox && strip.top >= headerBox.top - 1 && strip.bottom <= headerBox.bottom + 1,
        tabsBeforeActions: !!actionsBox && strip.right <= actionsBox.left + 1,
        activeMeetsContent: !!activeBox && !!workspaceBox && Math.abs(activeBox.bottom - workspaceBox.top) <= 2,
      };
    });
    expect(narrowHeaderLayout).toEqual({ inTitleBand: true, tabsBeforeActions: true, activeMeetsContent: true });
    await expect(tabs.filter({ hasText: "first.md" })).toBeVisible();
    await tabStrip.getByRole("button", { name: "Close guide.md" }).click();
    await expect(panel).toBeVisible();
    await expect(tabs.filter({ hasText: "first.md" })).toHaveAttribute("aria-selected", "true");
    await page.getByTestId("editorwisely-maximize").click();
    await expect(fileWindow).toHaveAttribute("data-maximized", "true");
    await page.getByTestId("desktop-maximized-app-controls").getByTestId("editorwisely-close").click();
    await expect(fileWindow).toHaveCount(0);
  });

  test("Workbench browses Markdown from the host directory tree without a second MarkWisely sidebar", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await page.getByTestId("markwisely-open-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-entry").filter({ hasText: "guide.md" }).click();

    const tree = page.getByTestId("editorwisely-tree");
    await expect(tree).toBeVisible();
    await expect(tree.getByTestId("editorwisely-tree-file").filter({ hasText: "guide.md" })).toBeVisible();
    await expect(page.getByTestId("markwisely-sidebar")).toHaveCount(0);
    await expect(page.getByTestId("markwisely-sidebar-toggle")).toHaveCount(0);
    await expect(page.getByTestId("filewisely-document-tabs").getByRole("tab", { selected: true })).toContainText("guide.md");
    await tree.getByTestId("editorwisely-tree-choose-folder").click();
    const folderDialog = page.getByRole("dialog", { name: "Choose folder" });
    await folderDialog.getByTestId("markwisely-folder-entry").filter({ hasText: "logs" }).click();
    await folderDialog.getByRole("button", { name: "Use this folder" }).click();
    // Remote mock lists a flat fixture; assert the Workbench breadcrumb moved, not entry absence.
    await expect(tree.locator(".local-fs-crumb.is-current")).toHaveAttribute("title", "/home/e2e/logs");
    await expect(page.getByTestId("markwisely-sidebar")).toHaveCount(0);
  });

  test("Workbench trees stay isolated when the active host changes", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await page.getByTestId("markwisely-open-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-entry").filter({ hasText: "guide.md" }).click();
    await expect(page.getByTestId("editorwisely-tree-file").filter({ hasText: "guide.md" })).toBeVisible();
    await expect(page.getByTestId("markwisely-sidebar")).toHaveCount(0);

    await api.openSecondSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await page.getByTestId("markwisely-open-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-entry").filter({ hasText: "guide.md" }).click();
    await expect(page.getByTestId("editorwisely-tree")).toBeVisible();
    await expect(page.getByTestId("markwisely-sidebar")).toHaveCount(0);
  });

  test("MarkWisely export offers styled HTML, PDF, and Word outputs", async ({ page }) => {
    await page.addInitScript(() => {
      const root = window.top as Window & { __e2ePrintCalls?: number };
      root.__e2ePrintCalls ??= 0;
      window.print = () => { root.__e2ePrintCalls = (root.__e2ePrintCalls ?? 0) + 1; };
    });
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    await page.getByTestId("markwisely-new-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-name").fill("toolbar-actions.md");
    await page.getByTestId("markwisely-create-submit").click();

    const panel = page.getByTestId("markwisely-panel");
    const toolbar = panel.locator(".vditor-toolbar");
    await expect(toolbar).toBeHidden({ timeout: 30_000 });
    await expect(panel.locator(".vditor-toolbar")).toHaveCount(1);
    const actionMenuButton = panel.getByTestId("markwisely-document-actions");
    const selectAction = async (name: string) => {
      await actionMenuButton.click();
      await panel.getByTestId("markwisely-action-menu").getByRole("menuitem", { name, exact: true }).click();
    };
    await actionMenuButton.click();
    await expect(panel.getByTestId("markwisely-action-menu").getByRole("menuitem").filter({ hasText: /^Open Markdown$|^Open Folder$|^Save$|^Save As$|^Export$/ })).toHaveCount(5);
    await panel.getByTestId("markwisely-action-menu").getByRole("menuitem", { name: "Open Markdown" }).click();
    const openDialog = page.getByRole("dialog", { name: "Open Markdown file" });
    await expect(openDialog).toBeVisible();
    await openDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(panel.locator(".vditor-ir")).toBeVisible();

    await selectAction("Open Folder");
    const folderDialog = page.getByRole("dialog", { name: "Choose folder" });
    await expect(folderDialog).toBeVisible();
    await folderDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(panel.locator(".vditor-ir")).toBeVisible();

    const editor = panel.locator('.vditor-ir [contenteditable="true"]').first();
    await editor.click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("TOOLBAR_SAVE_AS_CONTENT");
    await selectAction("Save");
    await expect.poll(async () => (await api.getLastPreviewSave())?.content ?? "").toContain("TOOLBAR_SAVE_AS_CONTENT");

    await selectAction("Save As");
    const saveAsFolder = page.getByRole("dialog", { name: "Choose folder" });
    await expect(saveAsFolder).toBeVisible();
    await saveAsFolder.getByRole("button", { name: "Use this folder" }).click();
    await expect(page.getByTestId("markwisely-create-view")).toBeVisible();
    await page.getByTestId("markwisely-file-name").fill("toolbar-copy.md");
    await page.getByTestId("markwisely-save-as-submit").click();
    await expect(page.getByTestId("filewisely-document-tabs").getByRole("tab", { selected: true })).toContainText("toolbar-copy.md");
    await expect.poll(async () => (await api.getLastPreviewSave())?.content ?? "").toContain("TOOLBAR_SAVE_AS_CONTENT");

    await editor.click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("UNSAVED_EXPORT_CONTENT");
    await expect(editor).toContainText("UNSAVED_EXPORT_CONTENT");

    const openExportMenu = () => selectAction("Export");
    await openExportMenu();
    const exportMenu = panel.getByTestId("markwisely-export-menu");
    await expect(exportMenu).toBeVisible();
    await expect(exportMenu.getByRole("button")).toHaveText(["HTML", "PDF", "Word (.docx)"]);
    await expect(exportMenu.getByText("Install Pandoc to enable more formats.")).toBeVisible();
    await expect(exportMenu.getByRole("button", { name: /markdown/i })).toHaveCount(0);

    await api.setNextDialogSaveResult(null);
    await panel.getByTestId("markwisely-export-menu").getByRole("button", { name: "HTML" }).click();
    await expect(exportMenu).toHaveCount(0);
    await expect.poll(() => api.getLocalText("/tmp/markwisely-toolbar-export.html")).toBeNull();

    await api.failNextLocalWrite();
    await openExportMenu();
    await panel.getByTestId("markwisely-export-menu").getByRole("button", { name: "HTML" }).click();
    await expect(page.getByTestId("statusbar-toast-err").filter({ hasText: "Document export failed" })).toBeVisible();

    await openExportMenu();
    await panel.getByTestId("markwisely-export-menu").getByRole("button", { name: "HTML" }).click();
    await expect(page.getByTestId("statusbar-toast-ok").filter({ hasText: "/tmp/markwisely-toolbar-export.html" })).toBeVisible();
    await expect.poll(() => api.getLocalText("/tmp/markwisely-toolbar-export.html")).toContain("UNSAVED_EXPORT_CONTENT");
    await expect(exportMenu).toHaveCount(0);

    await openExportMenu();
    await panel.getByTestId("markwisely-export-menu").getByRole("button", { name: "Word (.docx)" }).click();
    await expect(page.getByTestId("statusbar-toast-ok").filter({ hasText: "/tmp/markwisely-toolbar-export.docx" })).toBeVisible();
    await expect(editor).toContainText("UNSAVED_EXPORT_CONTENT");
    const binaryExport = await api.getLastLocalBytesWrite();
    expect(binaryExport).toMatchObject({ path: "/tmp/markwisely-toolbar-export.docx" });
    expect(binaryExport?.base64).toMatch(/^UEsDB/);

    await openExportMenu();
    await api.setNextDialogSaveResult(null);
    await panel.getByTestId("markwisely-export-menu").getByRole("button", { name: "PDF" }).click();
    await expect(exportMenu).toHaveCount(0);
    await expect.poll(() => api.getLastLocalBytesWrite()).toMatchObject({ path: "/tmp/markwisely-toolbar-export.docx" });

    await openExportMenu();
    await api.setNextDialogSaveResult("/tmp/markwisely-toolbar-export.pdf");
    await api.failNextLocalWrite();
    await panel.getByTestId("markwisely-export-menu").getByRole("button", { name: "PDF" }).click();
    await expect(page.getByTestId("statusbar-toast-err").filter({ hasText: "Document export failed" })).toBeVisible();
    await expect(editor).toContainText("UNSAVED_EXPORT_CONTENT");

    await openExportMenu();
    await api.setNextDialogSaveResult("/tmp/latest.json");
    await panel.getByTestId("markwisely-export-menu").getByRole("button", { name: "PDF" }).click();
    await expect(page.getByTestId("statusbar-toast-ok").filter({ hasText: "/tmp/latest.pdf" })).toBeVisible();
    const pdfExport = await api.getLastLocalBytesWrite();
    expect(pdfExport).toMatchObject({ path: "/tmp/latest.pdf" });
    expect(pdfExport?.base64).toMatch(/^JVBERi0/);
    await expect(panel.getByTestId("markwisely-pdf-preview")).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => (window as Window & { __e2ePrintCalls?: number }).__e2ePrintCalls ?? 0)).toBe(0);
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const pdfBytes = Uint8Array.from(Buffer.from(String(pdfExport?.base64), "base64"));
    const pdfDocument = await getDocument({ data: pdfBytes, useWorkerFetch: false }).promise;
    const pdfText = (await (await pdfDocument.getPage(1)).getTextContent()).items
      .flatMap((item) => "str" in item ? [item.str] : [])
      .join(" ");
    expect(pdfText).toContain("UNSAVED_EXPORT_CONTENT");
    expect(pdfText).toContain("MarkWisely");
    await expect(panel.locator(".vditor-ir")).toBeVisible();
  });

  test("MarkWisely editor resizes after maximizing and restoring its window", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    const panel = page.getByTestId("markwisely-panel");
    const fileWindow = page.getByTestId("editorwisely-window");
    await page.getByTestId("markwisely-new-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-name").fill("resize-check.md");
    await page.getByTestId("markwisely-create-submit").click();
    const editor = panel.locator(".vditor-ir");
    await expect(editor).toBeVisible({ timeout: 30_000 });
    const contentEditable = panel.locator('.vditor-ir [contenteditable="true"]').first();
    await contentEditable.fill("# ChirpStack open-source LoRaWAN(R) Network Server\n\nA paragraph to preserve layout after repeated window changes.");
    await expect(contentEditable).toContainText("ChirpStack open-source LoRaWAN(R) Network Server");

    const eastResize = page.getByTestId("desktop-window-resize-e");
    const resizeBox = await eastResize.boundingBox();
    expect(resizeBox).toBeTruthy();
    await page.mouse.move(resizeBox!.x + resizeBox!.width / 2, resizeBox!.y + resizeBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(resizeBox!.x + resizeBox!.width / 2 - 480, resizeBox!.y + resizeBox!.height / 2);
    await page.mouse.up();
    await expect.poll(async () => (await fileWindow.boundingBox())?.width ?? 0).toBeLessThan(700);
    const editorHost = panel.locator(".markwisely-editor");
    await expect.poll(async () => {
      const editorBox = await panel.locator('.vditor-ir [contenteditable="true"]').first().boundingBox();
      const hostBox = await editorHost.boundingBox();
      return editorBox && hostBox ? editorBox.width / hostBox.width : 0;
    }).toBeGreaterThan(0.8);
    const narrowBox = await eastResize.boundingBox();
    expect(narrowBox).toBeTruthy();
    await page.mouse.move(narrowBox!.x + narrowBox!.width / 2, narrowBox!.y + narrowBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(narrowBox!.x + narrowBox!.width / 2 + 700, narrowBox!.y + narrowBox!.height / 2);
    await page.mouse.up();
    await expect.poll(async () => (await fileWindow.boundingBox())?.width ?? 0).toBeGreaterThan(900);
    await expect.poll(async () => {
      const sizes = await page.evaluate(() => {
        const root = document.querySelector('[data-testid="markwisely-panel"]');
        const inner = root?.querySelector(".vditor-content");
        const host = root?.querySelector(".markwisely-editor");
        return inner && host ? inner.getBoundingClientRect().width / host.getBoundingClientRect().width : 0;
      });
      return sizes;
    }).toBeGreaterThan(0.98);

    for (let toggle = 0; toggle < 3; toggle += 1) {
      const maximize = await fileWindow.getAttribute("data-maximized") === "true"
        ? page.getByTestId("desktop-maximized-app-controls").getByTestId("editorwisely-maximize")
        : page.getByTestId("editorwisely-maximize");
      await maximize.click();
      await expect(fileWindow).toHaveAttribute("data-maximized", toggle % 2 === 0 ? "true" : "false");
      await expect.poll(async () => {
        const layout = await contentEditable.evaluate((node) => {
          const range = document.createRange();
          range.selectNodeContents(node.querySelector("h1") ?? node);
          return {
            textLines: new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size,
            headingWidth: node.querySelector("h1")?.getBoundingClientRect().width ?? 0,
          };
        });
        const editRect = await contentEditable.boundingBox();
        return layout.textLines <= 2 && Boolean(editRect && editRect.width > 240);
      }).toBe(true);
    }
    await expect(fileWindow).toHaveAttribute("data-maximized", "true");
    await expect(page.locator(".app-shell")).toHaveClass(/desktop-app-chrome-mode/);
    await expect(page.getByTestId("home-directory-button")).toBeHidden();
    await expect(page.locator(".tab-bar")).toBeHidden();
    await expect(page.getByTestId("chrome-new-session")).toBeHidden();
    await expect(page.getByTestId("ai-engineer-tool")).toBeHidden();
    await expect(page.getByTestId("local-fs-tool")).toBeHidden();
    await expect(page.getByTestId("theme-switcher-trigger")).toBeHidden();
    await expect(page.getByTestId("locale-switcher-trigger")).toBeHidden();
    const appChrome = page.getByTestId("desktop-maximized-app-controls");
    await expect(appChrome).toBeVisible();
    await expect(appChrome.getByTestId("desktop-app-window-title")).toHaveCount(0);
    await expect(fileWindow.locator(".desktop-app-window-head")).toHaveCount(0);
    await appChrome.getByTestId("editorwisely-maximize").click();
    await expect(fileWindow).toHaveAttribute("data-maximized", "false");
    await expect(page.locator(".app-shell")).not.toHaveClass(/desktop-app-chrome-mode/);
    await expect(page.getByTestId("home-directory-button")).toBeVisible();
    await expect(page.locator(".tab-bar")).toBeVisible();

    await expect.poll(async () => {
      const editorBox = await panel.locator('.vditor-ir [contenteditable="true"]').first().boundingBox();
      return editorBox?.width ?? 0;
    }).toBeGreaterThan(240);
    await expect.poll(async () => {
      const sizes = await page.evaluate(() => {
        const panel = document.querySelector('[data-testid="markwisely-panel"]');
        const content = panel?.querySelector(".vditor-content");
        const host = panel?.querySelector(".markwisely-editor");
        return content && host ? content.getBoundingClientRect().width - host.getBoundingClientRect().width : Infinity;
      });
      return sizes;
    }).toBeLessThanOrEqual(2);
    const restoredSizes = await page.evaluate(() => {
      const panel = document.querySelector('[data-testid="markwisely-panel"]');
      const rect = (selector: string) => {
        const node = panel?.querySelector(selector);
        return node ? node.getBoundingClientRect().width : 0;
      };
      return {
        editor: rect('.vditor-ir [contenteditable="true"]'),
        host: rect(".markwisely-editor"),
        wrapper: rect(".preview-markdown-wysiwyg"),
        vditor: rect(".vditor"),
        content: rect(".vditor-content"),
      };
    });
    expect(restoredSizes.host).toBeGreaterThan(300);
    expect(restoredSizes.editor).toBeGreaterThan(240);
    expect(restoredSizes.content).toBeLessThanOrEqual(restoredSizes.host + 2);
  });

  test("MarkWisely picker filters non-Markdown files and autosaves before leaving a document", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();
    const panel = page.getByTestId("markwisely-panel");
    await page.getByTestId("markwisely-new-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    await page.getByTestId("markwisely-file-name").fill("note.md");
    await page.getByTestId("markwisely-create-submit").click();
    await expect(panel.locator(".vditor-ir")).toBeVisible({ timeout: 30_000 });
    await expect(panel.getByRole("button", { name: /All files|全部文件/i })).toHaveCount(0);
    await panel.getByTestId("markwisely-document-actions").click();
    await panel.getByRole("menuitem", { name: "Open Markdown" }).click();
    const markdownPicker = page.getByRole("dialog", { name: "Open Markdown file" });
    await expect(markdownPicker.getByRole("button", { name: "note.md" })).toBeVisible();
    await expect(markdownPicker.getByText("app.log")).toHaveCount(0);
    await markdownPicker.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Close note.md" }).click();
    await expect(page.getByTestId("markwisely-home")).toBeVisible();
    await page.getByTestId("markwisely-open-document").click();
    await page.getByRole("dialog", { name: "Choose folder" }).getByRole("button", { name: "Use this folder" }).click();
    const markdownEntry = page.getByRole("dialog", { name: "Open file" }).getByRole("button", { name: "note.md" });
    await expect(markdownEntry).toBeVisible();
    await markdownEntry.click();
    await expect(panel.locator(".vditor-ir")).toContainText("UNIQUE_WYSIWYG_MARKER_42", { timeout: 30_000 });

    await page.getByRole("button", { name: "Close note.md" }).click();
    await expect(page.getByTestId("markwisely-home")).toBeVisible();
    await page.getByTestId("markwisely-new-document").click();
    const chooseNextFolder = page.getByRole("dialog", { name: "Choose folder" });
    await expect(chooseNextFolder.getByTestId("local-fs-crumb-e2e")).toHaveAttribute("title", "/home/e2e");
    await chooseNextFolder.getByRole("button", { name: "Cancel" }).click();
    await panel.getByRole("button", { name: /note\.md/ }).click();
    await expect(panel.locator(".vditor-ir")).toContainText("UNIQUE_WYSIWYG_MARKER_42", { timeout: 30_000 });

    const editor = panel.locator('.vditor-ir [contenteditable="true"]').first();
    await editor.click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("unsaved draft");
    await page.getByRole("button", { name: "Close note.md" }).click();
    await expect(page.getByTestId("markwisely-home")).toBeVisible();
    expect((await api.getLastPreviewSave())?.content).toContain("unsaved draft");
    await panel.getByRole("button", { name: /note\.md/ }).click();
    await expect(panel.locator(".vditor-ir")).toContainText("unsaved draft");
  });

  test("titlebar Chat and Desktop controls switch in one click", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();

    const chatButton = page.getByTestId("ai-engineer-tool");
    const desktopButton = page.getByTestId("local-fs-tool");
    const actions = page.locator(".chrome-titlebar-actions");
    await expect(actions).toHaveCSS("-webkit-app-region", "no-drag");
    await expect(chatButton).toHaveCSS("-webkit-app-region", "no-drag");
    await expect(desktopButton).toHaveCSS("-webkit-app-region", "no-drag");

    const clickAndVerifyHitTarget = async (button: typeof chatButton) => {
      const hitTargetInsideButton = await button.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const target = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        );
        return target != null && el.contains(target);
      });
      expect(hitTargetInsideButton).toBe(true);
      await button.click();
    };

    await clickAndVerifyHitTarget(chatButton);
    const chat = page.locator(".ai-engineer-panel:not(.is-home-workspace)");
    await expect(chat).toBeVisible();
    await clickAndVerifyHitTarget(desktopButton);
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
    await expect(chat).toHaveAttribute("aria-hidden", "true");
    await expect(chat).toHaveAttribute("inert", "");
    await clickAndVerifyHitTarget(chatButton);
    await expect(chat).toBeVisible();
    await expect(page.getByTestId("host-desktop-panel")).toHaveCount(0);

    for (let cycle = 0; cycle < 5; cycle += 1) {
      await expect(desktopButton).toBeEnabled();
      await clickAndVerifyHitTarget(desktopButton);
      await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
      await expect(chat).toHaveAttribute("aria-hidden", "true");
      await expect(chatButton).toBeEnabled();
      await clickAndVerifyHitTarget(chatButton);
      await expect(chat).toBeVisible();
      await expect(page.getByTestId("host-desktop-panel")).toHaveCount(0);
    }
  });

  test("Host tool opens desktop side panel with dock", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
    await expect(page.getByTestId("host-desktop-surface")).toBeVisible();
    await expect(page.getByTestId("host-desktop-dock")).toBeVisible();
    await expect(page.getByTestId("dock-app-files")).toBeVisible();
    await expect(page.getByTestId("dock-app-processes")).toBeVisible();
    await expect(page.getByTestId("dock-app-browser")).toBeVisible();
    await expect(page.getByTestId("dock-app-terminal")).toBeVisible();
    await expect(page.getByTestId("dock-app-ai-linux")).toBeVisible();
    await expect(page.getByTestId("dock-app-portforward")).toBeVisible();
    await expect(page.locator(".app-shell.desktop-mode")).toBeVisible();
    await expect(page.getByTestId("host-desktop-empty")).toBeVisible();

    const panelBox = await page.getByTestId("host-desktop-panel").boundingBox();
    const termBox = await page
      .locator(".terminal-stack [data-testid='terminal-view'].active")
      .boundingBox();
    expect(panelBox).toBeTruthy();
    expect(termBox).toBeTruthy();
    expect(panelBox!.x).toBeLessThanOrEqual(termBox!.x + 1);
    expect(panelBox!.x + panelBox!.width).toBeGreaterThanOrEqual(
      termBox!.x + termBox!.width - 1,
    );
  });

  test("Local desktop omits port forward", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openHome();
    await page.getByTestId("local-fs-tool").click();
    await expect(page.getByTestId("dock-app-terminal")).toBeVisible();
    await expect(page.getByTestId("dock-app-portforward")).toHaveCount(0);
  });

  test("SSH desktop port forward opens a compact table", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-portforward").click();
    await expect(page.getByTestId("port-forward-window")).toBeVisible();
    await expect(page.getByTestId("port-forward-table")).toBeVisible();
    await expect(page.getByTestId("port-forward-table").getByRole("columnheader")).toHaveCount(5);
    await expect(page.getByTestId("port-forward-add")).toBeVisible();
    await expect(page.getByTestId("port-forward-row")).toHaveCount(0);
    const box = await page.getByTestId("port-forward-window-float").boundingBox();
    expect(box).toBeTruthy();
    expect(box!.width).toBeLessThan(700);
    expect(box!.height).toBeLessThan(320);
    await page.getByTestId("port-forward-add").click();
    await expect(page.getByTestId("port-forward-intent-picker")).toBeVisible();
    await page.getByTestId("port-forward-intent-local").click();
    await expect(page.getByTestId("port-forward-intent-picker")).toHaveCount(0);
    const row = page.getByTestId("port-forward-row");
    await expect(row.getByTestId("port-forward-kind")).toHaveAttribute("data-kind", "local");
    await row.getByTestId("port-forward-remote-port").fill("3306");
    await row.getByTestId("port-forward-local-port").fill("3306");
    await row.getByTestId("port-forward-start").click();
    await expect(page.getByTestId("port-forward-address")).toContainText("127.0.0.1:3306");
    await expect(page.getByTestId("port-forward-hint")).toBeVisible();
    await expect(page.getByTestId("port-forward-copy")).toBeVisible();
    await page.getByTestId("port-forward-close").click();
    await expect(page.getByTestId("port-forward-window")).toHaveCount(0);
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
  });

  test("Desktop omits the menubar and keeps host identity on the status bar", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();

    const panel = page.getByTestId("host-desktop-panel");
    await expect(panel).toBeVisible();
    await expect(page.locator(".host-desktop-menubar")).toHaveCount(0);
    await api.setHostMachineName("e2e-machine");
    await expect(page.locator(".host-stats-statusbar")).toContainText("e2e-machine", { timeout: 5_000 });
    await expect(panel.getByRole("heading", { name: "e2e@127.0.0.1" })).toHaveCount(0);

    await page.getByTestId("ai-engineer-tool").click();
    const chat = page.locator(".ai-engineer-panel:not(.is-home-workspace)");
    await expect(chat.locator(".workspace-panel-head-actions .workspace-panel-icon-btn")).toBeVisible();
  });

  test("maximized Desktop app covers the Dock and reveals it from the bottom edge", async ({
    page,
  }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-files").click();

    const app = page.getByTestId("host-file-manager-panel");
    await page.getByTestId("host-file-manager-maximize").click();
    await expectMaximizedDesktopAppToFillWindow(page, app);
    await expect(page.locator(".host-desktop-menubar")).toHaveCount(0);
    const appChrome = page.getByTestId("desktop-maximized-app-controls");
    await expect(appChrome).toBeVisible();
    await expect(appChrome.getByTestId("desktop-app-window-title")).toBeVisible();
    await expect(app.locator(".desktop-app-window-head")).toHaveCount(0);
    await expect(appChrome.getByTestId("host-file-manager-minimize")).toHaveCount(0);
    await expect(appChrome.getByTestId("host-file-manager-maximize")).toBeVisible();
    await expect(appChrome.getByTestId("host-file-manager-close")).toBeVisible();
    // Chip layout: restore + close sit beside the title on the left, not beside the OS controls.
    const chromeBox = await appChrome.boundingBox();
    const titleBox = await appChrome.getByTestId("desktop-app-window-title").boundingBox();
    const restoreBox = await appChrome.getByTestId("host-file-manager-maximize").boundingBox();
    const closeBox = await appChrome.getByTestId("host-file-manager-close").boundingBox();
    expect(chromeBox && titleBox && restoreBox && closeBox).toBeTruthy();
    expect(restoreBox!.x).toBeGreaterThanOrEqual(titleBox!.x + titleBox!.width - 2);
    expect(closeBox!.x).toBeGreaterThan(restoreBox!.x);
    expect(closeBox!.x + closeBox!.width).toBeLessThan(chromeBox!.x + chromeBox!.width / 2);

    const stage = page.locator(".host-desktop-stage");
    const stageBox = await stage.boundingBox();
    const appBoxBeforeReveal = await app.boundingBox();
    expect(stageBox && appBoxBeforeReveal).toBeTruthy();
    expect(appBoxBeforeReveal!.y + appBoxBeforeReveal!.height).toBeGreaterThanOrEqual(
      stageBox!.y + stageBox!.height - 2,
    );

    const dock = page.getByTestId("host-desktop-dock");
    await expect(dock).toHaveAttribute("data-visible", "false");
    const revealZone = page.getByTestId("host-desktop-dock-reveal-zone");
    const revealBox = await revealZone.boundingBox();
    expect(revealBox).toBeTruthy();
    await page.mouse.move(
      revealBox!.x + revealBox!.width / 2,
      revealBox!.y + revealBox!.height / 2,
    );
    await expect(dock).toHaveAttribute("data-visible", "true");

    const appBoxAfterReveal = await app.boundingBox();
    expect(appBoxAfterReveal).toEqual(appBoxBeforeReveal);
    await dock.getByTestId("dock-app-files").click();
    await expect(app).toHaveAttribute("data-maximized", "true");

    await page.mouse.move(stageBox!.x + 24, stageBox!.y + 24);
    await expect(dock).toHaveAttribute("data-visible", "true");
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    });
    await expect(dock).toHaveAttribute("data-visible", "false");
    await dock.getByTestId("dock-app-files").focus();
    await expect(dock).toHaveAttribute("data-visible", "true");

    await appChrome.getByTestId("host-file-manager-maximize").click();
    await expect(app).toHaveAttribute("data-maximized", "false");
    await expect(page.locator(".sidebar-shell")).toBeHidden();
    await expect(page.locator(".host-stats-statusbar")).toBeVisible();
    await expect(page.locator(".host-desktop-menubar")).toHaveCount(0);
    await expect(appChrome).toHaveCount(0);
    await expect(dock).toHaveAttribute("data-visible", "true");

    await page.getByTestId("host-file-manager-maximize").click();
    await expect(dock).toHaveAttribute("data-visible", "false");
    // Maximized: the app has no minimize beside the OS controls. Restore, then minimize.
    await expect(page.getByTestId("desktop-maximized-app-controls").getByTestId("host-file-manager-minimize")).toHaveCount(0);
    await page.getByTestId("desktop-maximized-app-controls").getByTestId("host-file-manager-maximize").click();
    await expect(app).toHaveAttribute("data-maximized", "false");
    await page.getByTestId("host-file-manager-minimize").click();
    await expect(app).toHaveCount(0);
    await expect(dock).toHaveAttribute("data-visible", "true");

    await dock.getByTestId("dock-app-files").click();
    await expect(app).toHaveAttribute("data-maximized", "false");
    await expect(dock).toHaveAttribute("data-visible", "true");
    await page.getByTestId("host-file-manager-maximize").click();
    await expect(appChrome).toBeVisible();
    await appChrome.getByTestId("host-file-manager-close").click();
    await expect(app).toHaveCount(0);
    await expect(dock).toHaveAttribute("data-visible", "true");
  });

  test("dock apps open as Markdown-style floats over the desktop", async ({
    page,
  }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();

    await page.getByTestId("dock-app-files").click();
    const files = page.getByTestId("host-file-manager-panel");
    await expect(files).toBeVisible();
    await expect(files).toHaveAttribute("data-maximized", "false");
    await expect(page.getByTestId("host-file-manager-float")).toBeVisible();
    await expect(
      page.getByTestId("host-desktop-surface").getByTestId("host-file-manager-panel"),
    ).toBeVisible();

    await page.getByTestId("host-file-manager-maximize").click();
    await expectMaximizedDesktopAppToFillWindow(page, files);

    await page.getByTestId("desktop-maximized-app-controls").getByTestId("host-file-manager-maximize").click();
    await expect(files).toHaveAttribute("data-maximized", "false");

    await page.getByTestId("host-file-manager-minimize").click();
    await expect(files).toHaveCount(0);
    await page.getByTestId("dock-app-files").click();
    await expect(files).toBeVisible();
    await page.getByTestId("host-file-manager-close").click();
    await expect(files).toHaveCount(0);

    await page.getByTestId("dock-app-processes").click();
    const processes = page.getByTestId("host-process-manager-panel");
    await expect(processes).toBeVisible();
    await expect(page.getByTestId("host-process-manager-float")).toBeVisible();
    await page.getByTestId("host-process-manager-maximize").click();
    await expectMaximizedDesktopAppToFillWindow(page, processes);
    await page.getByTestId("desktop-maximized-app-controls").getByTestId("host-process-manager-maximize").click();
    await expect(processes).toHaveAttribute("data-maximized", "false");
    await page.getByTestId("host-process-manager-minimize").click();
    await expect(page.getByTestId("host-process-manager-panel")).toHaveCount(0);

    await page.getByTestId("dock-app-browser").click();
    await expect(page.getByTestId("host-browser-panel")).toBeVisible();
    await expect(page.getByTestId("host-browser-float")).toBeVisible();
    await expect(page.getByTestId("host-browser-panel")).toHaveAttribute(
      "data-chrome",
      "icon-title",
    );
    await expect(page.getByTestId("desktop-app-window-leading")).toBeVisible();
    await page.getByTestId("host-browser-minimize").click();
    await expect(page.getByTestId("host-browser-panel")).toHaveCount(0);
    await expect(page.getByTestId("host-desktop-dock")).toBeVisible();
  });

  test("desktop windows can slide behind the translucent Dock", async ({ page }) => {
    await gotoApp(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-files").click();

    const app = page.getByTestId("host-file-manager-panel");
    const float = page.getByTestId("host-file-manager-float");
    const dock = page.getByTestId("host-desktop-dock");
    const dockApp = page.getByTestId("dock-app-files");
    const head = app.locator(".desktop-app-window-head");
    const before = await float.boundingBox();
    const headBox = await head.boundingBox();
    const dockBox = await dock.boundingBox();
    const stageBox = await page.locator(".host-desktop-stage").boundingBox();
    expect(before && headBox && dockBox && stageBox).toBeTruthy();

    await page.mouse.move(headBox!.x + headBox!.width / 2, headBox!.y + headBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(headBox!.x + headBox!.width / 2, headBox!.y + headBox!.height / 2 + 700, { steps: 8 });
    await page.mouse.up();

    const moved = await float.boundingBox();
    expect(moved).toBeTruthy();
    expect(moved!.y + moved!.height).toBeGreaterThan(dockBox!.y);
    expect(moved!.y).toBeGreaterThan(before!.y);
    expect(moved!.y).toBeLessThan(stageBox!.y + stageBox!.height);
    const dockHit = await dockApp.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        ?.closest(".host-desktop-dock") != null;
    });
    expect(dockHit).toBe(true);

    const dockAlpha = await dock.evaluate((element) => {
      const value = getComputedStyle(element).backgroundColor;
      const rgba = value.match(/rgba?\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
      const slash = value.match(/\/\s*([\d.]+)\s*\)/);
      return rgba ? Number(rgba[1]) : slash ? Number(slash[1]) : 1;
    });
    expect(dockAlpha).toBeLessThan(0.8);
  });

  test("Terminal and AI Linux reuse the session and exit restores the terminal", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1680, height: 1100 });
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();

    await page.getByTestId("dock-app-terminal").click();
    const surface = page.getByTestId("host-desktop-surface");
    const terminalFloat = page.getByTestId("host-terminal-float");
    await expect(surface.locator("[data-testid='terminal-view'].active")).toBeVisible();
    await expect(surface.locator(".xterm")).toBeVisible();
    const termHost = surface.locator(".tw-terminal-host");
    const termHostBox = await termHost.boundingBox();
    expect(termHostBox && termHostBox.height).toBeGreaterThan(80);
    await expect(page.getByTestId("terminal-view")).toHaveCount(1);

    const beforeDrag = await terminalFloat.boundingBox();
    expect(beforeDrag).toBeTruthy();
    await page.mouse.move(beforeDrag!.x + 48, beforeDrag!.y + 14);
    await page.mouse.down();
    await page.mouse.move(beforeDrag!.x + 110, beforeDrag!.y + 64, { steps: 8 });
    await page.mouse.up();
    const afterDrag = await terminalFloat.boundingBox();
    expect(afterDrag!.x).toBeGreaterThan(beforeDrag!.x + 40);
    expect(afterDrag!.y).toBeGreaterThan(beforeDrag!.y + 30);

    const beforeResize = afterDrag!;
    const handle = terminalFloat.getByTestId("desktop-window-resize-se");
    const handleBox = await handle.boundingBox();
    expect(handleBox).toBeTruthy();
    await page.mouse.move(
      handleBox!.x + handleBox!.width / 2,
      handleBox!.y + handleBox!.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(handleBox!.x + 70, handleBox!.y + 50, { steps: 8 });
    await page.mouse.up();
    const afterResize = await terminalFloat.boundingBox();
    expect(afterResize!.width).toBeGreaterThan(beforeResize.width + 30);
    expect(afterResize!.height).toBeGreaterThan(beforeResize.height + 20);

    await page.getByTestId("host-terminal-maximize").click();
    const stageBox = await page.locator(".host-desktop-stage").boundingBox();
    const dock = page.getByTestId("host-desktop-dock");
    const maxBox = await page.getByTestId("host-terminal-panel").boundingBox();
    expect(stageBox && maxBox).toBeTruthy();
    expect(maxBox!.y + maxBox!.height).toBeGreaterThanOrEqual(
      stageBox!.y + stageBox!.height - 2,
    );
    await expect(dock).toHaveAttribute("data-visible", "false");
    await page.getByTestId("host-terminal-maximize").click();

    await page.getByTestId("host-terminal-minimize").click();
    await expect(page.locator(".terminal-stack [data-testid='terminal-view']")).toHaveCount(1);
    await expect(surface.locator("[data-testid='terminal-view']")).toHaveCount(0);

    await page.getByTestId("dock-app-ai-linux").click();
    await expect(surface.locator(".ai-engineer-panel.is-desktop-embed")).toBeVisible();
    await expect(page.locator(".ai-engineer-panel.is-desktop-embed")).toHaveCount(1);
    await expect(surface.getByTestId("ai-engineer-composer")).toBeVisible({
      timeout: 20_000,
    });

    await page.getByTestId("host-ai-linux-close").click();
    await expect(surface.locator(".ai-engineer-panel.is-desktop-embed")).toHaveCount(0);
    await page.getByTestId("ai-engineer-tool").click();
    await expect(page.getByTestId("host-desktop-panel")).toHaveCount(0);
    await expect(page.locator(".app-shell.desktop-mode")).toHaveCount(0);
    await expect(
      page.locator(".terminal-stack [data-testid='terminal-view'].active"),
    ).toBeVisible();
    await expect(
      page.locator(".ai-engineer-panel:not(.ai-engineer-panel-parked)"),
    ).toBeVisible();
  });

  test("new host dialog stays above the desktop", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
    await page.getByTestId("chrome-new-session").click();
    const dialog = page.getByTestId("ssh-host-group");
    await expect(dialog).toBeVisible();
    const above = await page.evaluate(() => {
      const modal = document.querySelector(".modal-backdrop");
      const desktop = document.querySelector("[data-testid='host-desktop-panel']");
      if (!modal || !desktop) return false;
      const modalZ = Number(getComputedStyle(modal).zIndex);
      const desktopZ = Number(getComputedStyle(desktop).zIndex);
      return modalZ > desktopZ;
    });
    expect(above).toBe(true);
  });

  test("desktop windows stay after leaving and returning", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-processes").click();
    const panel = page.getByTestId("host-process-manager-panel");
    await expect(panel).toBeVisible();

    const glyph = await page
      .locator("[data-testid='dock-app-processes'] .host-desktop-glyph")
      .boundingBox();
    const dot = await page
      .locator("[data-testid='dock-app-processes'] .host-desktop-dock-dot")
      .boundingBox();
    expect(glyph).toBeTruthy();
    expect(dot).toBeTruthy();
    expect(dot!.y).toBeGreaterThan(glyph!.y + glyph!.height - 1);

    const head = await panel.locator(".desktop-app-window-head").boundingBox();
    const close = await page.getByTestId("host-process-manager-close").boundingBox();
    expect(head).toBeTruthy();
    expect(close).toBeTruthy();
    expect(close!.height).toBeLessThanOrEqual(20);
    expect(close!.height).toBeLessThan(head!.height);

    await page.getByTestId("local-fs-tool").click();
    await expect(page.getByTestId("host-desktop-panel")).toHaveCount(0);
    await page.getByTestId("local-fs-tool").click();
    await expect(page.getByTestId("host-process-manager-panel")).toBeVisible();
  });

  test("Cmd/Ctrl+F opens desktop file manager search", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-files").click();

    const modifier = process.platform === "darwin" ? "Meta" : "Control";
    await page.keyboard.press(`${modifier}+KeyF`);

    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
    await expect(page.getByTestId("host-file-manager-panel")).toBeVisible();
    await expect(page.getByTestId("file-manager-search")).toBeFocused();
  });

  test("maximized Workbench keeps snap layouts above the filled desktop", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-filewisely").click();

    const panel = page.getByTestId("editorwisely-window");
    await expect(panel).toBeVisible();
    await page.getByTestId("editorwisely-maximize").click();
    await expect(panel).toHaveAttribute("data-maximized", "true");
    await expect(page.locator(".app-shell")).toHaveClass(/desktop-app-chrome-mode/);

    const maximize = page.getByTestId("desktop-maximized-app-controls").getByTestId("editorwisely-maximize");
    await maximize.hover();
    const menu = page.getByTestId("desktop-snap-layouts");
    await expect(menu).toBeVisible({ timeout: 3_000 });

    const hit = await page.evaluate(() => {
      const menuEl = document.querySelector<HTMLElement>('[data-testid="desktop-snap-layouts"]');
      if (!menuEl) return null;
      const box = menuEl.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + Math.min(24, box.height / 2);
      const top = document.elementFromPoint(x, y);
      return {
        inMenu: Boolean(top?.closest('[data-testid="desktop-snap-layouts"]')),
        tag: top?.tagName ?? null,
        testId: (top as HTMLElement | null)?.closest("[data-testid]")?.getAttribute("data-testid") ?? null,
      };
    });
    expect(hit).toBeTruthy();
    expect(hit!.inMenu).toBe(true);
  });

  test("Snap layouts place the current window then fill the rest with another open app", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-files").click();
    await page.getByTestId("dock-app-processes").click();

    const files = page.getByTestId("host-file-manager-panel");
    const processes = page.getByTestId("host-process-manager-panel");
    await expect(files).toBeVisible();
    await expect(processes).toBeVisible();
    await expect(files).toHaveAttribute("data-maximized", "false");

    // Bring Files to front so its maximize control is not covered by Processes.
    await page.getByTestId("dock-app-files").click();
    const maximize = files.getByTestId("host-file-manager-maximize");
    await maximize.hover();
    await expect(page.getByTestId("desktop-snap-layouts")).toBeVisible({ timeout: 3_000 });
    await expect(page.getByTestId("desktop-snap-layouts")).toHaveAttribute("data-phase", "pick");

    await page.locator('[data-testid="desktop-snap-cell"][data-layout="halves"][data-region="left"] button').click();

    await expect(files).toHaveAttribute("data-maximized", "false");
    await expect(page.getByTestId("desktop-snap-layouts")).toHaveAttribute("data-phase", "fill");
    await expect(page.getByTestId("desktop-snap-fill-apps")).toBeVisible();
    await expect(page.locator('[data-testid="desktop-snap-cell"][data-region="right"]')).toHaveAttribute("data-selected", "true");

    await page.locator('[data-testid="desktop-snap-fill-app"][data-app="processes"]').click();

    await expect(page.getByTestId("desktop-snap-layouts")).toHaveCount(0);
    await expect(files).toHaveAttribute("data-snapped", "true");
    await expect(processes).toHaveAttribute("data-snapped", "true");
    await expect(files.getByTestId("desktop-window-resize-e")).toHaveCount(0);
    await expect(processes.getByTestId("desktop-window-resize-e")).toHaveCount(0);
    await expect(page.locator(".host-desktop-stage")).toHaveAttribute("data-maximized-app", "true");
    await expect(page.getByTestId("host-desktop-dock")).toHaveAttribute("data-visible", "false");

    const geometry = await page.evaluate(() => {
      const stageEl = document.querySelector<HTMLElement>(".host-desktop-stage");
      const filesEl = document.querySelector<HTMLElement>('[data-testid="host-file-manager-float"]');
      const processesEl = document.querySelector<HTMLElement>('[data-testid="host-process-manager-float"]');
      if (!stageEl || !filesEl || !processesEl) return null;
      const stageBox = stageEl.getBoundingClientRect();
      const filesBox = filesEl.getBoundingClientRect();
      const processesBox = processesEl.getBoundingClientRect();
      return {
        stageWidth: stageBox.width,
        stageHeight: stageBox.height,
        stageBottom: stageBox.bottom,
        filesLeft: filesBox.left - stageBox.left,
        filesWidth: filesBox.width,
        filesBottom: filesBox.bottom,
        processesLeft: processesBox.left - stageBox.left,
        processesWidth: processesBox.width,
        processesBottom: processesBox.bottom,
      };
    });
    expect(geometry).toBeTruthy();
    expect(geometry!.filesLeft).toBeLessThan(8);
    expect(geometry!.filesWidth).toBeGreaterThan(geometry!.stageWidth * 0.4);
    expect(geometry!.filesWidth).toBeLessThan(geometry!.stageWidth * 0.6);
    expect(geometry!.processesLeft).toBeGreaterThan(geometry!.stageWidth * 0.4);
    expect(geometry!.processesWidth).toBeGreaterThan(geometry!.stageWidth * 0.4);
    expect(Math.abs(geometry!.filesBottom - geometry!.stageBottom)).toBeLessThanOrEqual(2);
    expect(Math.abs(geometry!.processesBottom - geometry!.stageBottom)).toBeLessThanOrEqual(2);

    const seam = page.getByTestId("desktop-snap-seam");
    await expect(seam).toBeVisible();
    const seamBox = await seam.boundingBox();
    expect(seamBox).toBeTruthy();
    await page.mouse.move(seamBox!.x + seamBox!.width / 2, seamBox!.y + seamBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(seamBox!.x + seamBox!.width / 2 + 120, seamBox!.y + seamBox!.height / 2);
    await page.mouse.up();
    const afterDrag = await page.evaluate(() => {
      const stageEl = document.querySelector<HTMLElement>(".host-desktop-stage");
      const filesEl = document.querySelector<HTMLElement>('[data-testid="host-file-manager-float"]');
      if (!stageEl || !filesEl) return null;
      const stageBox = stageEl.getBoundingClientRect();
      const filesBox = filesEl.getBoundingClientRect();
      return filesBox.width / stageBox.width;
    });
    expect(afterDrag).toBeTruthy();
    expect(afterDrag!).toBeGreaterThan(0.55);

    await maximize.click();
    await expect(files).toHaveAttribute("data-snapped", "false");
    await expect(page.getByTestId("desktop-snap-layouts")).toHaveCount(0);
  });

  test("an SSH folder shortcut stays on that host desktop and opens Files", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-files").click();
    const panel = page.getByTestId("host-file-manager-panel");
    await panel.locator('.local-fs-row[data-path="/home/e2e/logs"]').click({ button: "right" });
    await page.getByRole("menuitem", { name: "Add to Desktop" }).click();
    await page.getByTestId("host-file-manager-close").click();

    const shortcut = page.getByTestId("desktop-shortcut").filter({ hasText: "logs" });
    await expect(shortcut).toBeVisible();

    await api.openHome();
    await expect(page.getByTestId("desktop-shortcut")).toHaveCount(0);

    await api.openSshTab();
    if (!(await page.getByTestId("host-desktop-panel").isVisible())) {
      await page.getByTestId("local-fs-tool").click();
    }
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
    await expect(shortcut).toBeVisible();
    await shortcut.click();
    await expect(page.getByTestId("host-file-manager-panel")).toBeVisible();
    await expect(page.getByTestId("local-fs-path-breadcrumb")).toContainText("logs");

    await page.getByTestId("host-file-manager-close").click();
    await shortcut.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Remove from Desktop" }).click();
    await expect(page.getByTestId("desktop-shortcut")).toHaveCount(0);
  });

  test("an SSH folder shortcut is still there after reconnecting to the same host, and not on another host", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab("e2e-ssh-session-first");
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-files").click();
    const panel = page.getByTestId("host-file-manager-panel");
    await panel.locator('.local-fs-row[data-path="/home/e2e/logs"]').click({ button: "right" });
    await page.getByRole("menuitem", { name: "Add to Desktop" }).click();
    await page.getByTestId("host-file-manager-close").click();
    const shortcut = page.getByTestId("desktop-shortcut").filter({ hasText: "logs" });
    await expect(shortcut).toBeVisible();

    // A real reconnect gets a brand-new session id for the same host.
    await api.closeTab("e2e-ssh-session-first");
    await api.openSshTab("e2e-ssh-session-second");
    if (!(await page.getByTestId("host-desktop-panel").isVisible())) {
      await page.getByTestId("local-fs-tool").click();
    }
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
    await expect(shortcut).toBeVisible();

    // Another host keeps its own desktop.
    await api.openSecondSshTab();
    if (!(await page.getByTestId("host-desktop-panel").isVisible())) {
      await page.getByTestId("local-fs-tool").click();
    }
    await expect(page.getByTestId("host-desktop-panel")).toBeVisible();
    await expect(page.getByTestId("desktop-shortcut")).toHaveCount(0);
  });

  test("Workbench steps through images in the same folder", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.seedRemotePath("/home/e2e/a.png");
    await api.seedRemotePath("/home/e2e/b.png");
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-files").click();
    const panel = page.getByTestId("host-file-manager-panel");
    await panel.getByRole("button", { name: "Refresh" }).click();
    await panel.locator('[data-path="/home/e2e/a.png"]').dblclick();
    await expect(page.getByTestId("filewisely-image-preview")).toBeVisible();
    await expect(page.getByTestId("filewisely-image-next")).toBeVisible();
    await page.getByTestId("filewisely-image-next").click();
    await expect(page.getByRole("tab", { name: "b.png", selected: true })).toBeVisible();
    await expect(page.getByTestId("filewisely-image-preview")).toBeVisible();
    await page.getByTestId("filewisely-image-prev").click();
    await expect(page.getByRole("tab", { name: "a.png", selected: true })).toBeVisible();
  });

  test("Workbench hides image stepping when the folder has one image", async ({ page }) => {
    await gotoApp(page);
    const api = await twE2e(page);
    await api.openSshTab();
    await api.seedRemotePath("/home/e2e/only.png");
    await page.getByTestId("local-fs-tool").click();
    await page.getByTestId("dock-app-files").click();
    const panel = page.getByTestId("host-file-manager-panel");
    await panel.getByRole("button", { name: "Refresh" }).click();
    await panel.locator('[data-path="/home/e2e/only.png"]').dblclick();
    await expect(page.getByTestId("filewisely-image-preview")).toBeVisible();
    await expect(page.getByTestId("filewisely-image-prev")).toHaveCount(0);
    await expect(page.getByTestId("filewisely-image-next")).toHaveCount(0);
  });
});
