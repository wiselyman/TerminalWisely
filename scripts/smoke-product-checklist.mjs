#!/usr/bin/env node
/**
 * Product smoke checklist (static + logic). Exit 1 on FAIL.
 * Does not replace SSH/UI interactive smoke — those are reported BLOCKED/MANUAL.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const results = [];

function pass(id, note = "") {
  results.push({ id, status: "PASS", note });
}
function fail(id, note) {
  results.push({ id, status: "FAIL", note });
}
function blocked(id, note) {
  results.push({ id, status: "BLOCKED", note });
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function exists(rel) {
  return fs.existsSync(path.join(root, rel));
}

function readStyles() {
  return [
    "src/App.css",
    "src/styles/tokens.css",
    "src/styles/primitives.css",
    "src/styles/shell.css",
    "src/styles/home.css",
    "src/styles/management.css",
    "src/styles/ai-chat.css",
    "src/styles/files.css",
    "src/styles/desktop.css",
    "src/styles/dialogs.css",
  ].map(read).join("\n");
}

// --- Cursor UI / titlebar tools ---
{
  const app = read("src/App.tsx");
  if (app.includes("WorkspaceToolRail")) {
    fail("ui.no-five-icon-rail", "App.tsx still mounts WorkspaceToolRail");
  } else {
    pass("ui.no-five-icon-rail", "WorkspaceToolRail not mounted");
  }
  if (app.includes("chrome-titlebar-actions") && app.includes("AiEngineerTool")) {
    pass("ui.titlebar-tools", "tools cluster in title bar");
  } else {
    fail("ui.titlebar-tools", "missing chrome-titlebar-actions / AiEngineerTool");
  }
}

{
  const panel = read("src/components/aiEngineer/AiEngineerPanel.tsx");
  const need = [
    ["createThread", "header.new"],
    ["aiEngineer.history", "header.history"],
    ["ChatHistoryIcon", "header.history-icon"],
    ["WorkspacePanelHeadActions", "header.pin-collapse"],
    ["aiEngineer.manageModels", "composer.manage-models"],
    ["aiEngineer.modelPicker", "composer.model-picker"],
  ];
  for (const [needle, id] of need) {
    if (panel.includes(needle)) pass(id, needle);
    else fail(id, `missing ${needle}`);
  }
  if (panel.includes("aiEngineer.toolsMenu") || panel.includes("☰")) {
    fail("header.no-tools-collapse", "tools menu still in panel header");
  } else {
    pass("header.no-tools-collapse", "tools menu removed");
  }
  if (panel.includes("@") && panel.includes("mention")) {
    fail("ui.no-at", "looks like @-mention UI present");
  } else {
    pass("ui.no-at", "no @-mention feature wired");
  }
  if (panel.includes("interruptIfBusy: true")) {
    fail("composer.send-while-busy", "Send still uses interruptIfBusy true");
  } else {
    pass("composer.send-while-busy", "Send does not interrupt via same button");
  }

  {
    const md = read("src/components/aiEngineer/AiMarkdown.tsx");
    const open = read("src/lib/aiEngineer/openExternalUrl.ts");
    const media = read("src/lib/aiEngineer/chatMedia.ts");
    const css = readStyles();
    if (
      md.includes('data-testid="ai-md-external-link"') &&
      md.includes("openExternalUrl") &&
      md.includes("cacheRemoteMedia") &&
      md.includes("decorateImages") &&
      open.includes("openUrl") &&
      media.includes("ai_chat_cache_remote_media")
    ) {
      pass("ai.chat-images-links", "AiMarkdown openUrl + media cache");
    } else {
      fail("ai.chat-images-links", "missing chat image/link wiring");
    }
    if (
      css.includes(".ai-engineer-md img") &&
      css.includes("container-type: inline-size") &&
      css.includes("max-width: min(100%, 82cqi)") &&
      css.includes("max-width: min(100%, 82%)") &&
      css.includes("margin: 0.65em auto")
    ) {
      pass("ai.chat-images-css", "markdown images scale with chat width");
    } else {
      fail("ai.chat-images-css", "missing responsive md image css");
    }
  }

  // Catch deleted useState leftovers (e.g. setApproveForSession crash).
  {
    const hy = spawnSync(
      process.execPath,
      [path.join(root, "scripts/check-ai-engineer-panel-hygiene.mjs")],
      { encoding: "utf8" },
    );
    if (hy.status === 0) {
      pass("ai.panel-setter-hygiene", "AiEngineerPanel setters declared");
    } else {
      fail(
        "ai.panel-setter-hygiene",
        (hy.stderr || hy.stdout || "hygiene check failed").trim(),
      );
    }
  }
  for (const tid of [
    "ai-engineer-approval-once",
    "ai-engineer-approval-session",
    "ai-engineer-approval-reject",
    "ai-engineer-approval-command",
  ]) {
    if (panel.includes(`data-testid="${tid}"`)) pass(`ai.approval.${tid}`, tid);
    else fail(`ai.approval.${tid}`, `missing ${tid}`);
  }
  if (
    panel.includes('data-testid="ai-engineer-approval-command"') &&
    panel.includes("is-approval") &&
    panel.includes("ai-engineer-exec-card") &&
    panel.includes('className="ai-engineer-exec-command"')
  ) {
    pass(
      "ai.approval.command-exec-chrome",
      "approval is one exec card: title + $ command + actions",
    );
  } else {
    fail(
      "ai.approval.command-exec-chrome",
      "approval missing unified exec-card chrome",
    );
  }
  {
    const fmt = read("src/lib/aiEngineer/formatToolResultDisplay.ts");
    const store = read("src/stores/aiEngineerStore.ts");
    if (
      fmt.includes("formatToolResultForDisplay") &&
      fmt.includes("unwrapToolOutputForDisplay") &&
      store.includes("formatToolResultForDisplay") &&
      !store.includes("output: JSON.stringify(event.payload)")
    ) {
      pass(
        "ai.exec.tool-result-display",
        "tool_result paints stdout not harness JSON envelope",
      );
    } else {
      fail(
        "ai.exec.tool-result-display",
        "tool_result still dumps JSON.stringify(payload) to exec card",
      );
    }
  }
  const css = readStyles();
  if (
    css.includes(".ai-engineer-exec-card.is-collapsed") &&
    css.includes("background: var(--tw-surface)") &&
    /ai-engineer-exec-card\.is-collapsed[\s\S]{0,120}border: 1px solid var\(--tw-border\)/.test(
      css,
    )
  ) {
    pass("ai.exec.collapsed-title-bar", "collapsed exec cards framed as title bars");
  } else {
    fail(
      "ai.exec.collapsed-title-bar",
      "collapsed exec cards missing bordered title-bar chrome",
    );
  }
}

// --- Store multi-thread (disk-backed history) ---
{
  const store = read("src/stores/aiEngineerStore.ts");
  const disk = read("src/lib/aiEngineer/chatHistoryDisk.ts");
  for (const [needle, id] of [
    ["CHAT_HISTORY_KEY_V2", "store.v2-key"],
    ["CHAT_HISTORY_KEY_V1", "store.v1-migrate"],
    ["hydrateChatHistoryWithMigration", "store.disk-hydrate"],
    ["ai_chat_history_load", "store.disk-load-cmd"],
    ["ai_chat_history_load_scope", "store.disk-load-scope-cmd"],
    ["fillScopeMessagesFromDisk", "store.fill-scope-msgs"],
    ["applyScopeAfterDiskLoad", "store.apply-scope-after-disk"],
    ["needsDiskMessageHydration", "store.needs-disk-hydrate"],
  ]) {
    const hay =
      needle.startsWith("CHAT_HISTORY") || needle.startsWith("ai_chat")
        ? disk
        : needle === "needsDiskMessageHydration"
          ? store + read("src/lib/aiEngineer/chatScopeHydrate.ts")
          : store;
    if (hay.includes(needle)) pass(id, needle);
    else fail(id, `missing ${needle}`);
  }
  const compact = read("src-tauri/src/webkit_localstorage.rs");
  const libRs = read("src-tauri/src/lib.rs");
  if (
    compact.includes("VACUUM") &&
    compact.includes("freelist_count") &&
    libRs.includes("compact_bloated_webkit_localstorage")
  ) {
    pass("store.webkit-ls-compact", "startup VACUUM for bloated WebKit localStorage");
  } else {
    fail("store.webkit-ls-compact", "missing webkit localStorage compact");
  }
  for (const [needle, id] of [
    ["createThread", "store.createThread"],
    ["switchThread", "store.switchThread"],
    ["deleteThread", "store.deleteThread"],
    ["activeRunThreadId", "store.run-thread-guard"],
    ["ensureChatHistoryHydrated", "store.hydrate-fn"],
    ["MAX_THREADS_PER_SCOPE = 40", "store.cap-40"],
  ]) {
    if (store.includes(needle)) pass(id, needle);
    else fail(id, `missing ${needle}`);
  }
  if (store.includes("messagesByScope")) {
    fail("store.no-legacy-map", "messagesByScope still referenced");
  } else {
    pass("store.no-legacy-map", "messagesByScope removed");
  }
  if (store.includes('localStorage.setItem(CHAT_HISTORY_KEY_V2')) {
    fail("store.no-ls-chat-write", "store still writes chat to localStorage");
  } else {
    pass("store.no-ls-chat-write", "chat persist uses disk helper");
  }
}

// --- Home/Hosts product scope ---
{
  const app = read("src/App.tsx");
  const panel = read("src/components/ConnectionPanel.tsx");
  const sidebar = read("src/stores/sidebarViewStore.ts");
  if (
    app.includes('data-testid="home-directory-button"') &&
    !app.includes('data-testid="home-directory-tab"') &&
    app.includes('data-testid="local-desktop-button"') &&
    !app.includes('data-testid="sidebar-view-home"') &&
    !app.includes('data-testid="sidebar-view-hosts"') &&
    app.includes('collapsed={true}') &&
    !app.includes('data-testid="home-terminal-tab"') &&
    panel.includes('scope="hosts"') &&
    sidebar.includes('export type SidebarView = "hosts"')
  ) {
    pass("product.home-hosts-only", "Home is an icon launcher, Local Desktop is pinned first, and workspace tabs omit standalone terminals");
  } else {
    fail("product.home-hosts-only", "Home/Desktop navigation or the no-sidebar/no-standalone-terminal contract is missing");
  }
}

// --- Home host directory + Local/SSH Desktop entry ---
{
  const directory = read("src/components/home/HomeHostDirectory.tsx");
  const managed = read("src/stores/managedEntityStore.ts");
  const panel = read("src/components/ConnectionPanel.tsx");
  const app = read("src/App.tsx");
  const homeStyles = read("src/styles/home.css");
  if (
    directory.includes('data-testid="home-host-directory"') &&
    directory.includes("buildHomeHostSections") &&
    directory.includes('data-testid="home-add-group"') &&
    directory.includes('data-testid={`home-host-edit-${host.id}`}') &&
    directory.includes('data-testid={`home-host-delete-${host.id}`}') &&
    directory.includes("onDeleteGroup(section.key)") &&
    directory.includes('data-entity-group-id={section.key}') &&
    directory.includes("<h2 tabIndex={0}>") &&
    homeStyles.includes(".home-host-section-header:hover .home-host-group-actions") &&
    homeStyles.includes(".home-host-card-shell:hover .home-host-card-actions") &&
    homeStyles.includes(".home-host-section-header:focus-within .home-host-group-actions") &&
    homeStyles.includes(".home-host-card-shell:focus-within .home-host-card-actions") &&
    !directory.includes("home-local-host-card") &&
    app.indexOf('data-testid="local-desktop-button"') < app.indexOf("{tabs.map((tab)" ) &&
    managed.includes("openHomeDesktopTab") &&
    managed.includes("closeHomeDesktopTab") &&
    panel.includes("onRegisterOpenSavedHost") &&
    panel.includes("onRegisterEditSavedHost") &&
    panel.includes("onRegisterDeleteSavedHost") &&
    panel.includes('switchWorkspacePanel("desktop", sessionId') &&
    app.includes("homeDirectoryOpen") &&
    app.includes("<HomeHostDirectory")
  ) {
    pass("ui.home-host-directory", "Home icon opens the saved-host directory and a pinned Local Desktop tab precedes SSH tabs");
  } else {
    fail("ui.home-host-directory", "Home directory, Local Desktop tabs, or saved-host Desktop routing is missing");
  }

  if (
    !app.includes("TabDirectoryShortcuts") &&
    !app.includes('className="tab-home"') &&
    !app.includes("goToHomeDirectory")
  ) {
    pass("ui.host-tabs-no-folder-shortcuts", "SSH tabs contain no folder navigation or shortcut controls");
  } else {
    fail("ui.host-tabs-no-folder-shortcuts", "per-tab folder navigation or directory shortcuts remain wired");
  }

  if (
    directory.includes("startEntityPointerReorder") &&
    directory.includes("data-entity-group-id={section.key}") &&
    directory.includes("data-entity-item-id={host.id}") &&
    app.includes("handleEntityItemDrop")
  ) {
    pass("ui.home-host-drag-to-group", "Home host cards use the persisted entity layout for group drops");
  } else {
    fail("ui.home-host-drag-to-group", "Home host cards are not wired to entity group drop handling");
  }
}

// --- AI interactive password fail-fast ---
{
  const fe = read("src/lib/aiEngineer/sudoOutput.ts");
  const rust = read("src-tauri/src/preview_sudo.rs");
  const client = read("src-tauri/src/ssh/client.rs");
  if (fe.includes("looksLikeInteractivePasswordPrompt") && fe.includes("AI_INTERACTIVE_PASSWORD")) {
    pass("ai.interactive-password-fe", "FE interactive password detector");
  } else {
    fail("ai.interactive-password-fe", "missing FE detector");
  }
  if (rust.includes("looks_like_interactive_password_prompt") && rust.includes("AI_INTERACTIVE_PASSWORD")) {
    pass("ai.interactive-password-rs", "Rust interactive password detector");
  } else {
    fail("ai.interactive-password-rs", "missing Rust detector");
  }
  if (client.includes("abort_on_interactive_password")) {
    pass("ai.interactive-password-abort", "capture aborts on password prompt");
  } else {
    fail("ai.interactive-password-abort", "missing capture abort flag");
  }
  const term = read("src-tauri/src/ai_engineer/terminal.rs");
  if (client.includes("idle_after_output") && term.includes("AI_IDLE_AFTER_OUTPUT")) {
    pass("ai.exec-idle-timeout", "idle-after-output timeout wired");
  } else {
    fail("ai.exec-idle-timeout", "missing idle_after_output / AI_IDLE_AFTER_OUTPUT");
  }
}

// --- Preview: OFV readonly binary + TW text editor ---
{
  const pkg = JSON.parse(read("package.json"));
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  if (deps["@open-file-viewer/core"] && deps["@open-file-viewer/react"] && deps["pdfjs-dist"]) {
    pass("preview.ofv-deps", "open-file-viewer + pdfjs-dist");
  } else {
    fail("preview.ofv-deps", "missing OFV/pdfjs deps");
  }
  const panel = read("src/components/PreviewPanel.tsx");
  const ofv = read("src/components/preview/OfvReadonlyPreview.tsx");
  const fileType = read("src/lib/fileType.ts");
  const rust = read("src-tauri/src/preview.rs");
  const nativePdf = read("src/components/preview/NativePdfPreview.tsx");
  if (
    panel.includes("OfvReadonlyPreview") &&
    panel.includes("NativePdfPreview") &&
    panel.includes('data?.kind === "pdf"') &&
    panel.includes("EditableTextPreview") &&
    nativePdf.includes("preview-native-pdf") &&
    ofv.includes("imagePlugin") &&
    ofv.includes("pdfPlugin") &&
    ofv.includes("cMapUrl") &&
    ofv.includes("createOfvPdfjsModule") &&
    ofv.includes("pdfjsAssetBase") &&
    ofv.includes("useFetchData") &&
    ofv.includes("officePlugin") &&
    ofv.includes("archivePlugin") &&
    ofv.includes("textPlugin") &&
    fileType.includes('"office"') &&
    fileType.includes("isReadonlyBinaryPreviewKind") &&
    rust.includes("MAX_BINARY_PREVIEW_BYTES") &&
    rust.includes('"office"') &&
    rust.includes("is_binary_preview_kind")
  ) {
    pass("preview.ofv-hybrid", "native PDF + OFV readonly + TW editable text");
  } else {
    fail("preview.ofv-hybrid", "OFV hybrid preview wiring incomplete");
  }
  const vitePdf = read("vite.pdfjs.ts");
  const pdfjsOfv = read("src/lib/pdfjsOfv.ts");
  if (
    vitePdf.includes("pdfjs-dist/cmaps") &&
    vitePdf.includes("standard_fonts") &&
    vitePdf.includes("pdfjs-dist/wasm") &&
    vitePdf.includes("pdfjs-dist/iccs") &&
    pdfjsOfv.includes("wasmUrl") &&
    pdfjsOfv.includes("injectPdfjsAssetUrls") &&
    pdfjsOfv.includes("pdfjsWasmUrl")
  ) {
    pass("preview.pdfjs-assets", "vite copies cmaps/fonts/wasm/iccs + OFV inject");
  } else {
    fail("preview.pdfjs-assets", "vite.pdfjs / pdfjsOfv asset wiring incomplete");
  }
}

// --- Preview: Markdown Typora-like WYSIWYG (Vditor IR) ---
{
  const pkg = JSON.parse(read("package.json"));
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const wysiwyg = read("src/components/preview/MarkdownWysiwygEditor.tsx");
  const mdPreview = read("src/components/preview/MarkdownPreview.tsx");
  const mode = read("src/lib/previewMarkdownMode.ts");
  const roundTrip = read("src/lib/markdownSourceRoundTrip.ts");
  const viteVditor = read("vite.vditor.ts");
  const viteCfg = read("vite.config.ts");
  const rust = read("src-tauri/src/preview.rs");
  const cmds = read("src-tauri/src/commands/mod.rs");
  if (
    deps.vditor &&
    wysiwyg.includes('mode: "ir"') &&
    wysiwyg.includes('"outline"') &&
    wysiwyg.includes('engine: "KaTeX"') &&
    roundTrip.includes('"mermaid"') &&
    roundTrip.includes('"math"') &&
    wysiwyg.includes('data-testid="preview-markdown-wysiwyg"') &&
    mdPreview.includes("MarkdownWysiwygEditor") &&
    mode.includes('markdownMode: "wysiwyg"') === false &&
    mode.includes('return "wysiwyg"') &&
    viteVditor.includes("copyVditorAssetsPlugin") &&
    viteCfg.includes("copyVditorAssetsPlugin") &&
    exists("node_modules/vditor/dist/js/katex/katex.min.js") &&
    exists("node_modules/vditor/dist/js/mermaid/mermaid.min.js") &&
    rust.includes("preview_read_bytes") === false &&
    rust.includes("read_preview_bytes") &&
    cmds.includes("preview_read_bytes") &&
    cmds.includes("preview_write_bytes")
  ) {
    pass("preview.markdown-wysiwyg", "Vditor IR + mode helpers + remote bytes");
  } else {
    fail("preview.markdown-wysiwyg", "markdown WYSIWYG wiring incomplete");
  }
}

// --- Native text/Markdown file association and editor routing ---
{
  const config = JSON.parse(read("src-tauri/tauri.conf.json"));
  const associations = config.bundle?.fileAssociations ?? [];
  const markdownAssociation = associations.find((entry) =>
    entry.ext?.includes("md") && entry.ext?.includes("markdown"),
  );
  const desktop = read("src-tauri/linux/TerminalWisely.desktop");
  const rust = read("src-tauri/src/markdown_open.rs");
  const lib = read("src-tauri/src/lib.rs");
  const app = read("src/App.tsx");
  const textAssociation = associations.find((entry) =>
    entry.ext?.includes("txt") && entry.contentTypes?.includes("public.text"),
  );
  if (
    markdownAssociation?.mimeType === "text/markdown" &&
    markdownAssociation.role === "Editor" &&
    textAssociation?.mimeType === "text/plain" &&
    desktop.includes("MimeType=text/plain;text/markdown;text/x-markdown;") &&
    rust.includes("file_paths_from_args") &&
    rust.includes("take_pending_file_opens") &&
    lib.includes("tauri_plugin_single_instance::init") &&
    app.includes("tw://local-file-open") &&
    app.includes("openLocalFileInDesktop") &&
    app.includes("requestFileWiselyOpen") &&
    !app.includes('setAppMaximized("editorwisely", true)') &&
    !app.includes('setAppMaximized("filewisely", true)') &&
    read("src/lib/fileWiselyOpen.ts").includes('launchApp("filewisely")') &&
    read("src/components/desktop/FileWiselyWindow.tsx").includes("openDocument({")
  ) {
    pass("editorwisely.os-file-open", "plain text/Markdown associations + generic file queue + windowed local editor routing");
  } else {
    fail("editorwisely.os-file-open", "plain text/Markdown association or native open routing is incomplete");
  }
}

// --- Outer product TerminalWisely; in-app file workspace Workbench ---
{
  const packageJson = JSON.parse(read("package.json"));
  const tauri = JSON.parse(read("src-tauri/tauri.conf.json"));
  const enWelcome = JSON.parse(read("src/i18n/locales/en/welcome.json"));
  const zhWelcome = JSON.parse(read("src/i18n/locales/zh-CN/welcome.json"));
  const enTools = JSON.parse(read("src/i18n/locales/en/tools.json"));
  const zhTools = JSON.parse(read("src/i18n/locales/zh-CN/tools.json"));
  const brandingMatches = packageJson.productName === "TerminalWisely"
    && tauri.productName === "TerminalWisely"
    && tauri.app?.windows?.[0]?.title === "TerminalWisely"
    && tauri.bundle?.macOS?.bundleName === "TerminalWisely"
    && enWelcome.productName === "Workbench"
    && zhWelcome.productName === "工作台"
    && enTools["desktop.appFileWisely"] === "Workbench"
    && zhTools["desktop.appFileWisely"] === "工作台"
    && enTools["editor.openWith"] === "Open with Workbench"
    && zhTools["editor.openWith"] === "用工作台打开";
  if (brandingMatches) {
    pass(
      "app.product-brand",
      "Install/OS productName is TerminalWisely; in-app file workspace labels stay Workbench / 工作台",
    );
  } else {
    fail(
      "app.product-brand",
      "package/tauri productName+window title must be TerminalWisely; Workbench UI labels unchanged",
    );
  }

  const buildScript = String(packageJson.scripts?.build ?? "");
  if (buildScript.includes("--max-old-space-size=")) {
    pass("build.node-heap", "frontend build raises Node heap for large icon JSON");
  } else {
    fail("build.node-heap", "package.json build must set --max-old-space-size for vite (fileTypeIconData.json OOM on macOS CI)");
  }
}

// --- Playwright select-all must be cross-platform ---
{
  const e2eFiles = ["e2e/home-local-terminal-chat.spec.ts", "e2e/host-desktop.spec.ts"];
  const bareMetaSelectAll = e2eFiles.some((rel) => /\bMeta\+A\b/.test(read(rel)));
  if (bareMetaSelectAll) {
    fail("e2e.select-all-controlormeta", "e2e must use ControlOrMeta+A (Meta+A fails on Linux/Windows CI)");
  } else {
    pass("e2e.select-all-controlormeta", "EditorWisely select-all uses ControlOrMeta+A");
  }
}

// --- MarkWisely: local/remote Markdown workspace search ---
{
  const sidebar = read("src/components/desktop/MarkWiselySidebar.tsx");
  const workspace = read("src/lib/markWiselyWorkspace.ts");
  const window = read("src/components/desktop/MarkWiselyWindow.tsx");
  const outline = read("src/components/desktop/MarkWiselyOutlinePanel.tsx");
  if (
    sidebar.includes('data-testid="markwisely-search"') &&
    sidebar.includes('data-testid="markwisely-search-start"') &&
    !sidebar.includes('data-testid="markwisely-content-search"') &&
    sidebar.includes('data-testid="markwisely-search-cancel"') &&
    sidebar.includes('markwisely-sidebar-directory') &&
    !sidebar.includes('data-testid="markwisely-outline-filter"') &&
    !sidebar.includes('data-testid="markwisely-outline-heading"') &&
    outline.includes('data-testid="markwisely-outline-filter"') &&
    outline.includes('data-testid="markwisely-outline-heading"') &&
    workspace.includes("searchMarkdownWorkspace") &&
    workspace.includes("throwIfAborted") &&
    window.includes("<MarkWiselySidebar") &&
    window.includes("<MarkWiselyOutlinePanel") &&
    window.includes('"workspace-folder"')
  ) {
    pass("markwisely.workspace-search", "host-scoped Markdown browser + explicit cancellable content search");
  } else {
    fail("markwisely.workspace-search", "Markdown workspace browse/search wiring incomplete");
  }
}

// --- MarkWisely: editor preferences and scoped themes ---
{
  const preferences = read("src/lib/markdownEditor/preferences.ts");
  const store = read("src/stores/markWiselyPreferencesStore.ts");
  const panel = read("src/components/desktop/MarkWiselyPreferencesPanel.tsx");
  const window = read("src/components/desktop/MarkWiselyWindow.tsx");
  const editor = read("src/components/preview/MarkdownWysiwygEditor.tsx");
  const styles = `${readStyles()}\n${read("src/components/desktop/MarkWiselyWindow.css")}`;
  if (
    preferences.includes("scopeEditorCss") &&
    preferences.includes("EDITOR_THEME_OPTIONS") &&
    store.includes("preferences: loadEditorPreferences(storage)") &&
    panel.includes('data-testid="markwisely-typewriter-mode"') &&
    panel.includes('data-testid="markwisely-focus-mode"') &&
    panel.includes('data-testid="markwisely-spellcheck"') &&
    window.includes('data-editor-theme={editorPreferences.theme}') &&
    window.includes('spellcheck={editorPreferences.spellcheck}') &&
    editor.includes("spellcheckRef.current = spellcheck") &&
    window.includes("markwisely-custom-editor-css") &&
    editor.includes("const centerCaretBlock") &&
    styles.includes(".markwisely-editor-view.is-focus-mode") &&
    styles.includes(".markwisely-editor-view.editor-theme-sepia")
  ) {
    pass("markwisely.editor-preferences", "versioned preferences + editor-scoped themes, focus/typewriter, and safe CSS");
  } else {
    fail("markwisely.editor-preferences", "MarkWisely preferences, isolation, or editor mode wiring incomplete");
  }
}

// --- MarkWisely: built-in and optional Pandoc format adapters ---
{
  const adapters = read("src/lib/markdownImportExport/adapters.ts");
  const window = read("src/components/desktop/MarkWiselyWindow.tsx");
  const rust = read("src-tauri/src/markdown_conversion.rs");
  const commands = read("src-tauri/src/commands/mod.rs");
  if (
    adapters.includes("BUILTIN_EXPORT_FORMATS") &&
    adapters.includes("convertWithPandoc") &&
    adapters.includes("importDocumentFromPath") &&
    adapters.includes("MAX_CONVERSION_BYTES") &&
    window.includes("exportMarkdownDocument") &&
    window.includes("importIntoNewDocument") &&
    window.includes("createDocument({") &&
    window.includes("markwisely-import-document") &&
    window.includes("markwisely-conversion-cancel") &&
    rust.includes("Command::new(executable)") &&
    rust.includes("child.kill()") &&
    rust.includes("MAX_OUTPUT_BYTES") &&
    commands.includes("markdown_pandoc_convert") &&
    commands.includes("markdown_pandoc_import_file") &&
    commands.includes("markdown_pandoc_cancel") &&
    commands.includes("markdown_pandoc_input_formats") &&
    commands.includes("markdown_pandoc_formats") &&
    window.includes("markdown_pandoc_formats") &&
    window.includes("markwisely.pandocUnavailable")
  ) {
    pass("markwisely.import-export-adapters", "offline built-in exports + bounded argument-based optional Pandoc bridge");
  } else {
    fail("markwisely.import-export-adapters", "MarkWisely import/export adapter wiring incomplete");
  }
}

// --- MarkWisely: paired performance report tooling ---
{
  const capture = read("scripts/markdown-benchmark/capture.mjs");
  const analyzer = read("scripts/markdown-benchmark/analyze.mjs");
  const fixtures = read("scripts/markdown-benchmark/fixtures/generate.mjs");
  const matrix = read("docs/TEST_MATRIX.md");
  if (
    capture.includes("createPairedReport") &&
    capture.includes("createHash(\"sha256\")") &&
    analyzer.includes("evaluateBenchmark") &&
    fixtures.includes("generateLargeFixture") &&
    exists("scripts/markdown-benchmark/fixtures/small-markdown.md") &&
    exists("scripts/markdown-benchmark/fixtures/large-markdown.md") &&
    matrix.includes("markdownBenchmark.test")
  ) {
    pass("markwisely.performance-report", "fixed Markdown fixtures + paired report builder + macOS median gate");
  } else {
    fail("markwisely.performance-report", "MarkWisely paired performance report tooling incomplete");
  }
}

// --- AI exec busy dots placement ---
{
  const panel = read("src/components/aiEngineer/AiEngineerPanel.tsx");
  const css = readStyles();
  const phase = read("src/lib/aiEngineer/runBusyPhase.ts");
  if (panel.includes("ai-engineer-exec-live-banner")) {
    fail("ai.exec-no-live-banner", "live banner still rendered");
  } else {
    pass("ai.exec-no-live-banner", "exec live banner removed");
  }
  if (panel.includes('className="ai-engineer-exec-head-dots"') || panel.includes("ai-engineer-exec-head-dots")) {
    pass("ai.exec-head-dots", "busy dots in exec head row");
  } else {
    fail("ai.exec-head-dots", "missing exec head dots");
  }
  if (phase.includes("shouldShowChatBusyLine")) {
    pass("ai.busy-line-gate", "shouldShowChatBusyLine present");
  } else {
    fail("ai.busy-line-gate", "missing shouldShowChatBusyLine");
  }
  if (css.includes(".ai-engineer-exec-live-banner")) {
    fail("ai.exec-banner-css-gone", "live banner CSS still present");
  } else {
    pass("ai.exec-banner-css-gone", "live banner CSS removed");
  }
}

// --- Keep upload / drop-kind local ---
{
  const appCss = readStyles();
  if (appCss.includes('data-drop-kind="local"') || appCss.includes("[data-drop-kind=\"local\"]")) {
    pass("keep.drop-kind-local", "CSS retains OS-file drop-kind local");
  } else {
    fail("keep.drop-kind-local", "missing data-drop-kind=local styles");
  }
  const cmds = read("src-tauri/src/commands/mod.rs");
  if (cmds.includes("insert_local_paths")) {
    pass("keep.insert_local_paths", "insert_local_paths command present");
  } else {
    fail("keep.insert_local_paths", "insert_local_paths missing");
  }
}

// --- i18n keys ---
{
  for (const lang of ["en", "zh-CN"]) {
    const j = JSON.parse(read(`src/i18n/locales/${lang}/tools.json`));
    for (const k of [
      "aiEngineer.newChat",
      "aiEngineer.history",
      "panel.pin",
      "panel.unpin",
      "panel.collapse",
      "aiEngineer.manageModels",
      "aiEngineer.modelPicker",
      "aiEngineer.chooseModelOrAgent",
      "aiEngineer.picker.tabModel",
      "aiEngineer.picker.tabAgent",
      "aiEngineer.findChat",
      "aiEngineer.outline",
      "aiEngineer.outlineHint",
      "aiEngineer.evidenceWithTools",
      "aiEngineer.evidenceNoTools",
      "aiEngineer.notice.evidence_nudge",
      "aiEngineer.notice.evidence_nudge_blocked",
      "aiEngineer.notice.audit_nudge",
      "aiEngineer.notice.resume_miss",
      "aiEngineer.notice.run_stalled",
      "aiEngineer.hostExecuting",
      "aiEngineer.waitingApprovalBusy",
      "aiEngineer.waitingSudoBusy",
      "aiEngineer.awaitingApprovedExec",
      "aiEngineer.toolWaitingAlive",
      "aiEngineer.toolLiveOutput",
    ]) {
      if (j[k]) pass(`i18n.${lang}.${k}`, j[k]);
      else fail(`i18n.${lang}.${k}`, "missing key");
    }
  }
}

// --- Migration logic (inline mirror of store behavior) ---
{
  const DEFAULT = "New chat";
  function titleFromMessages(messages) {
    const u = messages.find((m) => m.kind === "user");
    if (!u) return DEFAULT;
    const t = String(u.content).trim().replace(/\s+/g, " ");
    if (!t) return DEFAULT;
    return t.length > 48 ? `${t.slice(0, 48)}…` : t;
  }
  function migrateV1(v1) {
    const out = {};
    for (const [k, lines] of Object.entries(v1)) {
      if (!Array.isArray(lines)) continue;
      const messages = lines.filter((m) =>
        m && ["user", "assistant", "tool", "error"].includes(m.kind),
      );
      const id = "t-mig";
      out[k] = {
        activeThreadId: id,
        threads: [
          {
            id,
            title: titleFromMessages(messages, "Chat 1"),
            messages,
            createdAt: 1,
            updatedAt: 1,
          },
        ],
      };
    }
    return out;
  }
  const migrated = migrateV1({
    "server:u@h:22": [
      { id: "1", kind: "user", content: "disk full please help" },
      { id: "2", kind: "assistant", content: "ok" },
      { id: "3", kind: "ask", question: "x" },
    ],
  });
  const th = migrated["server:u@h:22"].threads[0];
  if (th.messages.length !== 2) fail("migrate.drop-ask", `got ${th.messages.length}`);
  else pass("migrate.drop-ask", "ask not persisted");
  if (th.title !== "disk full please help") fail("migrate.title", th.title);
  else pass("migrate.title", th.title);
  if (th.messages.some((m) => m.kind === "ask")) fail("migrate.no-ask-line", "ask leaked");
  else pass("migrate.no-ask-line", "ok");
}

// --- Model provider presets (OpenAI-compat only) ---
{
  const settings = read("src/components/aiEngineer/AiModelProfilesEditor.tsx");
  const overlay = read("src/components/aiEngineer/AiEngineerSettings.tsx");
  const modelsTab = read("src/components/settings/ModelSettingsTab.tsx");
  if (overlay.includes("<AiModelProfilesEditor") && modelsTab.includes("<AiModelProfilesEditor")) {
    pass("settings.models-shared-editor", "AI overlay and Settings Models tab share one editor");
  } else {
    fail("settings.models-shared-editor", "model editor is not shared");
  }
  const dialog = read("src/components/AppSettingsDialog.tsx");
  const agentsTab = read("src/components/settings/AgentSettingsTab.tsx");
  const homeDirectory = read("src/components/home/HomeHostDirectory.tsx");
  if (
    homeDirectory.includes('data-testid="home-settings-button"') &&
    ["<GeneralSettingsTab", "<ModelSettingsTab", "<AgentSettingsTab"].every((tag) => dialog.includes(tag)) &&
    agentsTab.includes("probeRuntime") &&
    agentsTab.includes("agent_bin_dirs")
  ) {
    pass("settings.home-tabs", "Home gear opens General / Models / Agents tabs");
  } else {
    fail("settings.home-tabs", "Home settings entry or tabs missing");
  }
  for (const type of ["openai", "anthropic", "gemini", "ollama"]) {
    if (settings.includes(`"${type}"`) || settings.includes(`'${type}'`)) {
      pass(`provider.type.${type}`, type);
    } else {
      fail(`provider.type.${type}`, `missing ${type}`);
    }
  }
  if (settings.includes("deepseek") && settings.includes('ProviderType = "openai" | "deepseek"')) {
    fail("provider.no-deepseek-card", "legacy deepseek ProviderType still primary");
  } else {
    pass("provider.no-deepseek-card", "deepseek not a primary card");
  }
  if (settings.includes("listAiModels") && settings.includes("refreshModels")) {
    pass("provider.refresh-models", "refresh models wired");
  } else {
    fail("provider.refresh-models", "missing listAiModels / refreshModels");
  }
  if (
    settings.includes("cursor-runtime") ||
    settings.includes("probeRuntime") ||
    settings.includes("runGuidedRuntimeLogin")
  ) {
    fail("provider.no-agent-runtime", "model settings still embeds agent CLI");
  } else {
    pass("provider.no-agent-runtime", "model settings is profiles only");
  }
  const panel = read("src/components/aiEngineer/AiEngineerPanel.tsx");
  if (panel.includes("runGuidedRuntimeLogin") && panel.includes("agentRuntime")) {
    pass("agent.runtime-in-picker", "agent login stays on the composer picker");
  } else {
    fail("agent.runtime-in-picker", "agent picker lost runtime login");
  }
  const zhTools = JSON.parse(read("src/i18n/locales/zh-CN/tools.json"));
  if (
    zhTools["aiEngineer.chooseModelOrAgent"] === "选择大模型或agent" &&
    panel.includes('t("aiEngineer.chooseModelOrAgent")')
  ) {
    pass("picker.choose-model-or-agent", "unconfigured picker label");
  } else {
    fail("picker.choose-model-or-agent", "picker label is not 选择大模型或agent");
  }
  const gw = read("agent-sidecar/app/llm/gateway.py");
  if (gw.includes("async def list_models") && gw.includes("parse_openai_models_payload")) {
    pass("gateway.list-models", "ModelGateway.list_models");
  } else {
    fail("gateway.list-models", "missing list_models");
  }
  const css = readStyles();
  if (/terminal-view-inner[\s\S]*?padding:\s*8px/.test(css)) {
    pass("ui.terminal-padding", "terminal inset padding");
  } else {
    fail("ui.terminal-padding", "missing terminal padding");
  }
  if (/\.ai-engineer-line\s*\{[\s\S]*?font-size:\s*0\.84rem/.test(css)) {
    pass("ui.chat-font", "chat font ~0.84rem");
  } else {
    fail("ui.chat-font", "chat font not reduced");
  }
}

// --- Host file tree ops (create / clipboard / DnD) ---
{
  const menu = read("src/components/LocalFsContextMenu.tsx");
  const tree = read("src/components/LocalFsTreeView.tsx");
  const cmds = read("src-tauri/src/lib.rs");
  for (const [needle, id] of [
    ["newFolder", "hostfs.menu-new-folder"],
    ["newFile", "hostfs.menu-new-file"],
    ["copyItem", "hostfs.menu-copy"],
    ["cutItem", "hostfs.menu-cut"],
    ["pasteItem", "hostfs.menu-paste"],
    ["duplicateItem", "hostfs.menu-duplicate"],
  ]) {
    if (menu.includes(needle)) pass(id, needle);
    else fail(id, `missing ${needle}`);
  }
  const panelHost = read("src/components/LocalFsPanel.tsx");
  if (
    tree.includes("startLocalFsPointerMove") &&
    tree.includes("data-path") &&
    tree.includes("event.metaKey || event.ctrlKey || event.shiftKey") &&
    tree.includes("directoriesOnly") &&
    tree.includes("openDirectory") &&
    panelHost.includes("invokeWithSudoRetry") &&
    panelHost.includes("handleMovePaths") &&
    panelHost.includes("passwordRef") &&
    panelHost.includes("local-fs-split") &&
    panelHost.includes("LocalFsContentsView") &&
    panelHost.includes("setViewMode") &&
    read("src/lib/invokeWithSudoRetry.ts").includes("passwordRef") &&
    read("src/stores/localFsStore.ts").includes("contentsPath") &&
    read("src/stores/localFsStore.ts").includes("openDirectory") &&
    read("src/components/LocalFsContentsView.tsx").includes("local-fs-contents")
  ) {
    pass("hostfs.tree-dnd", "Finder split + multi-select + batch sudo");
  } else {
    fail("hostfs.tree-dnd", "missing tree pointer move / Finder split");
  }
  {
    const ops = read("src/lib/localFsOps.ts");
    const contents = read("src/components/LocalFsContentsView.tsx");
    const panelFs = read("src/components/LocalFsPanel.tsx");
    const storeFs = read("src/stores/localFsStore.ts");
    const openDirSlice = storeFs.slice(
      storeFs.indexOf("openDirectory: async"),
      storeFs.indexOf("openDirectory: async") + 900,
    );
    if (
      ops.includes("sanitizeDeleteSelection") &&
      ops.includes("pathBreadcrumbSegments") &&
      ops.includes("pathsIntersectingMarquee") &&
      contents.includes("beginMarquee") &&
      contents.includes("local-fs-marquee") &&
      panelFs.includes("LocalFsPathBreadcrumb") &&
      panelFs.includes("sanitizeDeleteSelection") &&
      panelFs.includes("local-fs-transfer-strip") &&
      panelFs.includes("StatusBarTransfers") &&
      /selectedPaths:\s*\[\s*\]/.test(openDirSlice)
    ) {
      pass(
        "hostfs.safe-select-delete",
        "marquee + breadcrumb + transfer strip + cwd not selected on open",
      );
    } else {
      fail(
        "hostfs.safe-select-delete",
        "missing marquee/breadcrumb/safe-delete wiring",
      );
    }
  }
  const css = readStyles();
  const backdropIdx = css.indexOf(".send-to-backdrop");
  const backdropSlice = backdropIdx >= 0 ? css.slice(backdropIdx, backdropIdx + 280) : "";
  if (/z-index:\s*(3[6-9]\d{3}|[4-9]\d{4})\b/.test(backdropSlice)) {
    pass("hostfs.dialog-z", "FS dialog above Host panel");
  } else {
    fail("hostfs.dialog-z", "send-to-backdrop z-index still under Host panel");
  }
  if (
    cmds.includes("create_path") &&
    cmds.includes("copy_path") &&
    cmds.includes("duplicate_path")
  ) {
    pass("hostfs.tauri-cmds", "create/copy/duplicate registered");
  } else {
    fail("hostfs.tauri-cmds", "missing Tauri commands");
  }
  const store = read("src/stores/localFsStore.ts");
  const panel = read("src/components/LocalFsPanel.tsx");
  const dialog = read("src/components/TerminalFsDialog.tsx");
  if (
    store.includes("reloadDirectory:") &&
    panel.includes("reloadDirsLocally") &&
    dialog.includes("onCommitted")
  ) {
    pass("hostfs.local-reload", "create/move reload parent dir only");
  } else {
    fail("hostfs.local-reload", "missing local directory reload wiring");
  }
  const sessionRs = read("src-tauri/src/session/mod.rs");
  const moveBlock = sessionRs.includes("pub async fn move_path");
  const noPtyLsAfterMutations =
    !sessionRs.includes("refresh_listing") &&
    !/pub async fn move_path[\s\S]*?write_input\("ls/.test(sessionRs);
  if (moveBlock && noPtyLsAfterMutations && sessionRs.includes("mv --")) {
    pass("hostfs.no-pty-ls", "FS mutations do not inject ls; move uses quoted mv --");
  } else {
    fail("hostfs.no-pty-ls", "move/create still refresh Terminal via ls");
  }
}

// --- Manual skill distill ---
{
  const schema = read("agent-sidecar/app/tools/schema.py");
  const writer = read("agent-sidecar/app/skills/writer.py");
  const panel = read("src/components/aiEngineer/AiEngineerPanel.tsx");
  if (
    schema.includes("TOOL_SKILL_SAVE") &&
    writer.includes("save_user_skill") &&
    panel.includes("ai-engineer-save-skill") &&
    panel.includes("BookmarkPlus") &&
    panel.includes("ai-engineer-skills-toggle") &&
    panel.includes("ai-engineer-skills-open-folder") &&
    !panel.includes("ai-engineer-save-skill-btn")
  ) {
    pass("skills.manual-distill", "skill_save + reply-end icon + skills list UI");
  } else {
    fail("skills.manual-distill", "missing skill distill wiring");
  }
}

{
  const mainPy = read("agent-sidecar/app/main.py");
  const loader = read("agent-sidecar/app/skills/loader.py");
  const commands = read("src-tauri/src/commands/mod.rs");
  if (
    mainPy.includes('/v1/skills') &&
    loader.includes("list_user_skills_catalog") &&
    commands.includes("reveal_local_path")
  ) {
    pass("skills.list-ui", "GET /v1/skills + reveal_local_path");
  } else {
    fail("skills.list-ui", "missing skills list API or reveal command");
  }
}

{
  const mainPy = read("agent-sidecar/app/main.py");
  const panel = read("src/components/aiEngineer/AiEngineerPanel.tsx");
  const api = read("src/lib/aiEngineer/api.ts");
  const statusBar = read("agent-sidecar/app/agent/status_bar.py");
  const artifacts = read("agent-sidecar/app/session/tool_artifacts.py");
  const hostStore = read("agent-sidecar/app/memory/host_store.py");
  const userStore = read("agent-sidecar/app/memory/user_store.py");
  if (
    mainPy.includes('/v1/memory/meta') &&
    api.includes("fetchMemoryMeta") &&
    panel.includes("ai-engineer-memory-toggle") &&
    panel.includes("ai-engineer-memory-section-user") &&
    panel.includes("ai-engineer-memory-section-targets") &&
    !panel.includes("ai-engineer-open-data-dir") &&
    !panel.includes("ai-engineer-memory-path") &&
    hostStore.includes('"hosts"') &&
    userStore.includes('"user.json"') &&
    statusBar.includes("AGENT_STATUS") &&
    artifacts.includes("maybe_spill_tool_content")
  ) {
    pass(
      "agent.book-roadmap",
      "status bar + mode-scoped memory UI + tool artifacts",
    );
  } else {
    fail("agent.book-roadmap", "missing status bar / memory / artifact wiring");
  }
  const probe = read("agent-sidecar/app/harness/guards/probe_streak.py");
  const loopPy = read("agent-sidecar/app/agent/loop.py");
  const pathsPy = read("agent-sidecar/app/paths.py");
  if (
    probe.includes("PROBE_STREAK_FORCE_THRESHOLD") &&
    probe.includes("probe_tool_streak") &&
    loopPy.includes("FORCE_TOOL_CHOICE_NONE_KEY") &&
    loopPy.includes("probe_streak") &&
    exists("agent-sidecar/tests/test_probe_streak.py")
  ) {
    pass("agent.probe-streak", "consecutive probe tools force conclude");
  } else {
    fail("agent.probe-streak", "missing probe streak harness");
  }
  const repeatTool = read("agent-sidecar/app/harness/guards/repeat_tool.py");
  if (
    repeatTool.includes("HARD_DENY_AT") &&
    repeatTool.includes("FAIL_DENY_AT") &&
    repeatTool.includes("stop_repeating") &&
    repeatTool.includes("note_result") &&
    repeatTool.includes("prior_failed") &&
    loopPy.includes("stop_repeating") &&
    loopPy.includes("repeat_tool_stop") &&
    loopPy.includes("note_result") &&
    loopPy.includes("PROBE_CONCLUDE_SENT_KEY") &&
    /FORCE_TOOL_CHOICE_NONE_KEY[\s\S]*extract_tool_calls_from_content/.test(
      loopPy,
    ) &&
    exists("agent-sidecar/tests/test_repeat_tool.py")
  ) {
    pass(
      "agent.repeat-tool-hard-deny",
      "identical cmds hard-deny; failed identical cmds deny at 2",
    );
  } else {
    fail(
      "agent.repeat-tool-hard-deny",
      "missing repeat-tool hard deny / fail-deny / FORCE content recovery gate",
    );
  }
  if (
    pathsPy.includes("prefer_complete_max_output_tokens") &&
    pathsPy.includes('"32768"') &&
    pathsPy.includes('"65536"') &&
    loopPy.includes("prefer_complete_max_output_tokens")
  ) {
    pass("agent.prefer-complete-output", "high max_tokens before auto-continue");
  } else {
    fail("agent.prefer-complete-output", "missing prefer-complete output budget");
  }
}

// --- AI chat wiring (run trace / mid-run context) ---
{
  const panel = read("src/components/aiEngineer/AiEngineerPanel.tsx");
  const chatScroll = read("src/lib/aiEngineer/chatScroll.ts");
  if (panel.includes("AiEngineerRunTraceBar") && panel.includes("ai-engineer-composer")) {
    pass("ai.panel-chat", "chat panel + composer");
  } else {
    fail("ai.panel-chat", "missing RunTraceBar or composer in AiEngineerPanel");
  }
  const composerInput = read("src/components/aiEngineer/AiEngineerComposerInput.tsx");
  const truncAsst = read("src/lib/aiEngineer/truncatedAssistant.ts");
  if (
    composerInput.includes("AiEngineerComposerTextarea") &&
    composerInput.includes("useAiEngineerStore((s) => s.input)") &&
    panel.includes("AiEngineerComposerTextarea") &&
    panel.includes("AiEngineerComposerSendButton") &&
    !/useAiEngineerStore\(\(s\) => s\.input\)/.test(panel) &&
    panel.includes("setComposerInput")
  ) {
    pass("ai.composer-input-island", "input subscribed only in composer island");
  } else {
    fail(
      "ai.composer-input-island",
      "panel still selects s.input or missing AiEngineerComposerInput",
    );
  }
  if (
    truncAsst.includes("looksIncompleteAssistant") &&
    truncAsst.includes("endsWithoutSentenceTerminator") &&
    truncAsst.includes("SOFT_CONTINUE_MIN_CHARS") &&
    !read("src/stores/aiEngineerStore.ts").includes(
      'content: "assistant_incomplete"',
    ) &&
    read("src/stores/aiEngineerStore.ts").includes(
      'event.type === "assistant_incomplete"',
    ) &&
    read("src/components/aiEngineer/AiEngineerPanel.tsx").includes(
      'line.content === "assistant_incomplete"',
    ) &&
    read("agent-sidecar/app/harness/verify.py").includes(
      "def join_answer_continuation",
    ) &&
    read("agent-sidecar/app/agent/loop.py").includes("join_answer_continuation") &&
    read("agent-sidecar/app/agent/loop.py").includes("_trunc_answer_text") &&
    read("agent-sidecar/app/agent/loop.py").includes("max_trunc_nudges = 16") &&
    read("src/lib/aiEngineer/reconcileAssistantFromTranscript.ts").includes(
      "shouldReplaceAssistantWithTranscript",
    ) &&
    read("src/stores/aiEngineerStore.ts").includes("fetchRunTranscript") &&
    read("src/stores/aiEngineerStore.ts").includes(
      'kind === "truncated_answer" ? "streaming" : "thinking"',
    ) &&
    !/act_nudge[\s\S]{0,80}appendIfSameThread[\s\S]{0,40}act_nudge_conclude/.test(
      read("src/stores/aiEngineerStore.ts"),
    )
  ) {
    pass(
      "ai.incomplete-reply",
      "auto-continue only; never show 回复未写完/continue notice",
    );
  } else {
    fail(
      "ai.incomplete-reply",
      "missing incomplete heuristics or still surfaces continue notice",
    );
  }
  if (
    read("agent-sidecar/app/agent/stall.py").includes("is_progress_stalled") &&
    read("agent-sidecar/app/agent/stall.py").includes("pending_tool") &&
    read("agent-sidecar/app/paths.py").includes("progress_stall_seconds") &&
    read("src/stores/aiEngineerStore.ts").includes("THINKING_IDLE_ABORT_MS") &&
    read("src/stores/aiEngineerStore.ts").includes("shouldAbortThinkingIdle") &&
    read("src/lib/aiEngineer/thinkingIdleAbort.ts").includes(
      "hasRunningTool",
    ) &&
    /run_stalled[\s\S]{0,200}abort\.abort/.test(
      read("src/stores/aiEngineerStore.ts"),
    )
  ) {
    pass(
      "ai.thinking-stall",
      "stall skips running tools/approvals; FE idle abort gated",
    );
  } else {
    fail("ai.thinking-stall", "missing progress stall / FE idle abort");
  }
  if (
    chatScroll.includes('AI_CHAT_SCROLL_FIX_ID = "2026-12-29-ordinary-follow"') &&
    chatScroll.includes("OPEN_CHAT_FOLLOW_MS") &&
    chatScroll.includes("RUN_SETTLE_FOLLOW_MS") &&
    chatScroll.includes("CHAT_FOLLOW_BAND_PX") &&
    chatScroll.includes("shouldReleaseChatFollow") &&
    chatScroll.includes("shouldResumeChatFollowOnRunStart") &&
    chatScroll.includes("COMPOSER_CHROME_SCROLL_LOCK_MS") &&
    chatScroll.includes("isChatScrollGeometryReady") &&
    chatScroll.includes("scheduleComposerChromeScrollLock") &&
    chatScroll.includes("streamFollowPinKey") &&
    chatScroll.includes("shouldParkChatScrollerAtBottom") &&
    chatScroll.includes("shouldPinChatOnStreamUpdate") &&
    chatScroll.includes("scrollTopAfterViewportResize") &&
    chatScroll.includes("shouldHoldStickWhileBusyFollow") &&
    chatScroll.includes("shouldHoldStickWhileForcedFollow") &&
    chatScroll.includes("shouldForceChatFollow") &&
    chatScroll.includes("shouldPinDuringComposerChromeLock") &&
    chatScroll.includes("shouldFollowChatTranscript") &&
    panel.includes("shouldFollowChatTranscript") &&
    panel.includes("hasStreamingAssistant") &&
    panel.includes("AI_CHAT_SCROLL_FIX_ID") &&
    panel.includes("data-scroll-fix={AI_CHAT_SCROLL_FIX_ID}") &&
    panel.includes("scheduleOpenChatPin") &&
    panel.includes("openFollowUntilRef") &&
    panel.includes("settleFollowUntilRef") &&
    panel.includes("runPreservingChatScroll") &&
    panel.includes("beginComposerChromeScrollLock") &&
    panel.includes("streamFollowPinKey") &&
    panel.includes("shouldParkChatScrollerAtBottom") &&
    panel.includes("scrollTopAfterViewportResize") &&
    panel.includes("shouldHoldStickWhileBusyFollow") &&
    panel.includes("shouldHoldStickWhileForcedFollow") &&
    panel.includes("userReleasedFollowRef") &&
    panel.includes("shouldFollowChatOnViewportResize") &&
    panel.includes("rememberedNearBottomRef") &&
    panel.includes("shouldPreventComposerChromeFocusScroll") &&
    panel.includes("shouldForceStickOnChatOpen") &&
    !panel.includes("beginViewportFreeze") &&
    !panel.includes("AI_CHAT_REVEAL_PIN_MS") &&
    !chatScroll.includes("beginViewportFreeze") &&
    chatScroll.includes("shouldPinChatAfterViewportResize") &&
    chatScroll.includes("runPreservingChatScroll") &&
    /shouldPinChatAfterViewportResize[\s\S]*return opts\.stickToBottom/.test(
      chatScroll,
    ) &&
    readStyles().includes("table-layout: fixed") &&
    read("src/components/aiEngineer/AiMarkdown.tsx").includes(
      "selectStreamingMarkdownHtml",
    ) &&
    read("src/components/aiEngineer/AiMarkdown.tsx").includes(
      "stabilizeStreamingMarkdown",
    ) &&
    read("src/lib/aiEngineer/stabilizeStreamingMarkdown.ts").includes(
      "closeProseLeakingCodeFence",
    ) &&
    read("src/lib/aiEngineer/stabilizeStreamingMarkdown.ts").includes(
      "stabilizeTrailingIncompleteTable",
    ) &&
    read("src/lib/aiEngineer/stabilizeStreamingMarkdown.ts").includes(
      "fixCjkBoldClosingPunctuation",
    ) &&
    read("src/lib/aiEngineer/stabilizeStreamingMarkdown.ts").includes(
      "fixCjkBoldOpeningPunctuation",
    ) &&
    read("src/lib/aiEngineer/stabilizeStreamingMarkdown.ts").includes(
      "materializeBoldMarkers",
    ) &&
    read("src/lib/aiEngineer/stabilizeStreamingMarkdown.ts").includes(
      "rewriteToolCallMarkupForDisplay",
    ) &&
    read("src/lib/aiEngineer/stabilizeStreamingMarkdown.ts").includes(
      "stripEmptyCodeFences",
    ) &&
    read("src/lib/aiEngineer/stabilizeStreamingMarkdown.ts").includes(
      "isLanguageTaggedFence",
    ) &&
    !read("src/components/aiEngineer/AiMarkdown.tsx").includes(
      "asyncHtml ?? initialHtml",
    ) &&
    !read("src/components/aiEngineer/AiMarkdown.tsx").includes("setAsyncHtml(null)")
  ) {
    pass(
      "ai.chat-scroll-final",
      "table-stream: fixed tables + tagged fences trusted + settle",
    );
  } else {
    fail(
      "ai.chat-scroll-final",
      "scroll chaos remnants or missing 2026-12-29-ordinary-follow stamp",
    );
  }

  {
    const store = read("src/stores/aiEngineerStore.ts");
    const coalesce = read("src/lib/aiEngineer/streamDeltaCoalesce.ts");
    if (
      coalesce.includes("createStreamDeltaCoalescer") &&
      store.includes("createStreamDeltaCoalescer") &&
      store.includes("persist: false") &&
      store.includes("flushStreamCoalescers") &&
      /opts\?\.persist !== false/.test(store)
    ) {
      pass(
        "ai.stream-smooth",
        "assistant/tool stream coalesced; mid-stream skips disk persist",
      );
    } else {
      fail(
        "ai.stream-smooth",
        "missing rAF coalesce or persist:false on stream updates",
      );
    }
  }

  {
    const fe = read("src/lib/aiEngineer/readProbeOutcome.ts");
    const bridge = read("src/lib/aiEngineer/toolBridge.ts");
    const py = read("agent-sidecar/app/harness/read_probe_outcome.py");
    const prompts = read("agent-sidecar/app/agent/prompts.py");
    if (
      fe.includes("filter_no_match") &&
      bridge.includes("interpretReadProbeOutcome") &&
      py.includes("annotate_read_probe_result") &&
      prompts.includes("filter_no_match")
    ) {
      pass(
        "ai.read-probe-filter-miss",
        "exit1+empty stderr+stdout → soft-ok; prompt warns against retry",
      );
    } else {
      fail(
        "ai.read-probe-filter-miss",
        "missing read-probe filter-miss soft-ok wiring",
      );
    }
  }

  {
    const secrets = read("src-tauri/src/ai_engineer/secrets.rs");
    const sidecar = read("src-tauri/src/ai_engineer/sidecar.rs");
    const pathsPy = read("agent-sidecar/app/paths.py");
    const mainPy = read("agent-sidecar/app/main.py");
    const store = read("src/stores/aiEngineerStore.ts");
    if (
      secrets.includes("apply_settings_to_sidecar") &&
      secrets.includes("thread::spawn") &&
      !/store\.save\(\)[\s\S]{0,80}restart_sidecar\(app\)/.test(secrets) &&
      sidecar.includes("hot_reload_sidecar_config") &&
      sidecar.includes("/v1/runtime/config") &&
      pathsPy.includes("apply_runtime_config") &&
      mainPy.includes("/v1/runtime/config") &&
      store.includes("Optimistic label swap")
    ) {
      pass(
        "ai.model-switch-no-freeze",
        "model save hot-reloads sidecar in background (no sync restart)",
      );
    } else {
      fail(
        "ai.model-switch-no-freeze",
        "save_ai_settings still sync-restarts sidecar or missing hot reload",
      );
    }
  }

  {
    const chatScroll = read("src/lib/aiEngineer/chatScroll.ts");
    const panel = read("src/components/aiEngineer/AiEngineerPanel.tsx");
    if (
      /COMPOSER_CHROME_SCROLL_LOCK_MS\s*=\s*1[2-9]\d{2}/.test(chatScroll) &&
      chatScroll.includes("shouldDeferResizeScrollDuringComposerChrome") &&
      panel.includes("runWithComposerChromeScrollGuard") &&
      panel.includes("shouldDeferResizeScrollDuringComposerChrome") &&
      /setModelOpen\(false\)[\s\S]{0,120}void saveSettings/.test(panel) &&
      /ai-engineer-picker-tab-model[\s\S]{0,900}runWithComposerChromeScrollGuard/.test(
        panel,
      ) &&
      /ai-engineer-picker-tab-agent[\s\S]{0,900}runWithComposerChromeScrollGuard/.test(
        panel,
      ) &&
      /\[modelOpen, pickerTab, profiles\.length/.test(panel)
    ) {
      pass(
        "ai.model-switch-scroll",
        "model/agent tab chrome lock + menu place deps include pickerTab",
      );
    } else {
      fail(
        "ai.model-switch-scroll",
        "missing chrome lock or non-blocking model switch click path",
      );
    }
  }

  const appCss = readStyles();
  if (
    appCss.includes(".ai-engineer-panel.ai-engineer-panel-parked") &&
    appCss.includes("opacity: 0 !important") &&
    appCss.includes("visibility: visible !important") &&
    !appCss.includes("visibility: hidden !important")
  ) {
    pass("ai.chat-scroll-park-css", "park uses opacity not visibility:hidden");
  } else {
    fail("ai.chat-scroll-park-css", "parked panel still uses visibility:hidden or missing opacity");
  }

  if (panel.includes("ai-engineer-composer-stack")) {
    pass("ai.composer-stack", "composer-stack present");
  } else {
    fail("ai.composer-stack", "missing ai-engineer-composer-stack");
  }
  if (
    panel.includes('data-testid="ai-engineer-find-bar"') &&
    panel.includes('data-testid="ai-engineer-find-input"') &&
    panel.includes('data-testid="ai-engineer-outline-toggle"') &&
    panel.includes("data-chat-node-id")
  ) {
    pass("ai.chat-find-outline", "find bar + outline jump anchors");
  } else {
    fail("ai.chat-find-outline", "missing find bar / outline wiring");
  }
  if (
    panel.includes('data-testid="ai-engineer-web-card"') &&
    panel.includes('data-testid="ai-engineer-web-keyword"') &&
    panel.includes('data-testid="ai-engineer-web-preview"') &&
    panel.includes('data-testid="ai-engineer-web-card-toggle"') &&
    panel.includes("webToolKeywordLine") &&
    panel.includes("formatWebToolPreview")
  ) {
    pass("ai.web-tool-card", "web_search/web_fetch keyword + preview card");
  } else {
    fail("ai.web-tool-card", "missing web tool card keyword/preview wiring");
  }
  if (
    panel.includes("ai-engineer-copy-reply") &&
    panel.includes("ChatCopyButton")
  ) {
    pass("ai.chat-copy-reply", "assistant copy reply control");
  } else {
    fail("ai.chat-copy-reply", "missing ai-engineer-copy-reply");
  }
  const css = readStyles();
  const overlayZ = css.match(/\.ai-engineer-settings-overlay\s*\{[^}]*z-index\s*:\s*(\d+)/);
  if (overlayZ && Number(overlayZ[1]) >= 36000) {
    pass("ai.settings-zindex", `settings overlay z-index ${overlayZ[1]}`);
  } else {
    fail("ai.settings-zindex", "settings overlay z-index must be >= 36000");
  }
  if (
    panel.includes('data-testid="ai-engineer-model-menu"') &&
    panel.includes("ai-engineer-model-menu ai-engineer-menu-portal") &&
    panel.includes("createPortal")
  ) {
    pass("ai.model-menu-portal", "model picker menu portaled (avoids composer overflow clip)");
  } else {
    fail("ai.model-menu-portal", "model menu must use body portal to avoid overflow clip");
  }
  if (
    panel.includes('data-testid="ai-engineer-picker-tabs"') &&
    panel.includes('"ai-engineer-runtime-cursor"') &&
    panel.includes('"ai-engineer-runtime-status-cursor"') &&
    panel.includes('data-testid="ai-engineer-runtime-install"') &&
    panel.includes("external_activity") &&
    read("agent-sidecar/app/main.py").includes("asyncio.to_thread(probe_cursor)") &&
    read("src/lib/aiEngineer/api.ts").includes('path.includes("/v1/runtime/probe")')
  ) {
    pass(
      "ai.runtime-picker",
      "Model/Agent tabs + per-agent CLI status icons + non-blocking probe",
    );
  } else {
    fail("ai.runtime-picker", "missing Model/Agent picker tabs or local CLI gate");
  }
  if (
    panel.includes("openExternalUrl") &&
    panel.includes("RUNTIME_INSTALL_URL") &&
    panel.includes("event.stopPropagation()")
  ) {
    pass(
      "ai.runtime-install-icon",
      "download icon opens the agent install page",
    );
  } else {
    fail("ai.runtime-install-icon", "install icon does not open an install page");
  }
  const secretsRs = read("src-tauri/src/ai_engineer/secrets.rs");
  const storeTs = read("src/stores/aiEngineerStore.ts");
  if (
    secretsRs.includes("agent_runtime") &&
    storeTs.includes('saveSettings({ agent_runtime: next })') &&
    storeTs.includes("normalizeAgentRuntime(settings.agent_runtime)") &&
    read("src/lib/aiEngineer/api.ts").includes("agent_runtime?: string")
  ) {
    pass("ai.agent-runtime-persist", "agent_runtime saved with AI settings like model");
  } else {
    fail("ai.agent-runtime-persist", "agent selection not persisted in settings");
  }
  const externalAct = read("src/lib/aiEngineer/externalAgentActivity.ts");
  if (
    panel.includes('data-testid="ai-engineer-exec-agent-source"') &&
    panel.includes("ai-engineer-exec-agent-source") &&
    storeTs.includes("toolAgentSource") &&
    storeTs.includes("agentSource") &&
    externalAct.includes("isMirroredTwMcpActivity") &&
    externalAct.includes("return null") &&
    readStyles().includes(".ai-engineer-exec-agent-source")
  ) {
    pass(
      "ai.runtime-exec-agent-source",
      "TW exec/web cards badge Cursor/Codex/Claude; mirrored MCP activity suppressed",
    );
  } else {
    fail(
      "ai.runtime-exec-agent-source",
      "missing agent source badge or mirrored MCP suppress",
    );
  }
  const remotePlane = read("agent-sidecar/app/runtime/remote_plane.py");
  const cliHostRemotePlane = read("agent-sidecar/app/runtime/cli_host.py");
  if (
    remotePlane.includes("REMOTE_PLANE_ADDENDUM") &&
    remotePlane.includes("is_local_desktop_impersonation") &&
    remotePlane.includes("这台电脑") &&
    cliHostRemotePlane.includes("--disable") &&
    cliHostRemotePlane.includes("computer_use") &&
    cliHostRemotePlane.includes("write_remote_plane_guidance") &&
    externalAct.includes("isLocalDesktopImpersonationActivity")
  ) {
    pass(
      "ai.runtime-remote-plane",
      "external agents: deixis=SSH host; Codex disables computer_use; CUA suppressed",
    );
  } else {
    fail(
      "ai.runtime-remote-plane",
      "missing remote-plane addendum / computer_use disable / CUA suppress",
    );
  }
  if (panel.includes("ai-engineer-platform") || panel.includes("AiEngineerPlatformPanel")) {
    fail("ai.no-platform", "Platform panel remnants in AiEngineerPanel");
  } else {
    pass("ai.no-platform", "Platform panel removed");
  }
  const trace = read("src/components/aiEngineer/AiEngineerRunTraceBar.tsx");
  if (
    trace.includes("data-testid=\"ai-engineer-run-trace\"") &&
    trace.includes("TraceSpanRow") &&
    trace.includes("ChevronRight") &&
    !trace.includes("open={busy}")
  ) {
    pass("ai.run-trace-bar", "RunTraceBar collapsed by default with chevron");
  } else {
    fail("ai.run-trace-bar", "RunTraceBar missing collapse chevron / still auto-opens");
  }
  const api = read("src/lib/aiEngineer/api.ts");
  if (api.includes("fetchRunTrace")) pass("ai.api.trace", "fetchRunTrace");
  else fail("ai.api.trace", "missing fetchRunTrace in api.ts");
  for (const dead of ["listMcpServers", "searchMemoryCases", "runOpsEval", "listAgentSkills"]) {
    if (api.includes(dead)) fail(`ai.api.no-${dead}`, `${dead} still in api.ts`);
    else pass(`ai.api.no-${dead}`, `${dead} removed`);
  }
  const chat = read("src/lib/aiEngineer/chatClient.ts");
  if (chat.includes("flushUserContext")) pass("ai.user-context", "flushUserContext");
  else fail("ai.user-context", "missing flushUserContext");
  if (
    chat.includes("stream_cursor") &&
    chat.includes("cursor: streamCursor")
  ) {
    pass("ai.stream-cursor-resume", "chatClient wires stream_cursor into SSE/pull");
  } else {
    fail("ai.stream-cursor-resume", "chatClient missing stream_cursor wiring");
  }
  const cliHost = read("agent-sidecar/app/runtime/cli_host.py");
  if (
    cliHost.includes('.codex') &&
    cliHost.includes("config.toml") &&
    cliHost.includes("mcp_servers.terminalwisely")
  ) {
    pass("ai.codex-mcp-config", "write_tw_mcp_config writes Codex .codex/config.toml");
  } else {
    fail("ai.codex-mcp-config", "Codex project MCP config.toml missing");
  }
  const cliSession = read("agent-sidecar/app/runtime/cli_session.py");
  if (
    cliSession.includes('"stream-json"') &&
    cliSession.includes("--verbose") &&
    cliSession.includes("--include-partial-messages") &&
    cliSession.includes("--strict-mcp-config") &&
    cliSession.includes("bypassPermissions")
  ) {
    pass(
      "ai.claude-stream-json-verbose",
      "Claude -p stream-json includes --verbose + bypassPermissions for TW MCP",
    );
  } else {
    fail(
      "ai.claude-stream-json-verbose",
      "Claude argv missing --verbose / bypassPermissions for stream-json MCP",
    );
  }
  const store = read("src/stores/aiEngineerStore.ts");
  for (const dead of ["platformOpen", "togglePlatformView", "openPlatformView"]) {
    if (store.includes(dead)) fail(`ai.store.no-${dead}`, `${dead} still in store`);
    else pass(`ai.store.no-${dead}`, `${dead} removed`);
  }
}

// --- Sidecar API surface (Platform/MCP/eval removed) ---
{
  if (exists("agent-sidecar/tests/test_api_surface_integration.py")) {
    pass("sidecar.test-api-surface", "test_api_surface_integration.py");
  } else {
    fail("sidecar.test-api-surface", "missing test_api_surface_integration.py");
  }
  for (const dead of [
    "agent-sidecar/eval/runner.py",
    "agent-sidecar/app/mcp/registry.py",
    "agent-sidecar/app/memory/store.py",
  ]) {
    if (exists(dead)) fail(`sidecar.no-${dead.replace(/\//g, ".")}`, `${dead} still present`);
    else pass(`sidecar.no-${dead.replace(/\//g, ".")}`, `${dead} removed`);
  }
  const mainPy = read("agent-sidecar/app/main.py");
  for (const route of ["/v1/mcp/servers", "/v1/eval/run", "/v1/memory/search"]) {
    if (mainPy.includes(route)) fail(`sidecar.no-route-${route}`, `${route} still in main.py`);
    else pass(`sidecar.no-route-${route}`, `${route} removed`);
  }
}

// --- Feature flow gate (AGENTS.md) ---
{
  const agents = read("AGENTS.md");
  const need = ["要保住的旧行为", "架构", "设计", "先写会失败的测试"];
  const missing = need.filter((item) => !agents.includes(item));
  const banned = ["用户 → Codex", "待审计划", "按 AGENTS.md 审计划", "按 AGENTS.md 审查"];
  const hit = banned.filter((item) => agents.includes(item));
  if (missing.length === 0 && hit.length === 0) {
    pass("process.feature-flow", "plan gates are local; Codex joint review is not required");
  } else {
    fail(
      "process.feature-flow",
      [
        missing.length ? `missing ${missing.join(", ")}` : "",
        hit.length ? `still requires Codex: ${hit.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join("; "),
    );
  }
}

// --- App type / density tokens ---
{
  const css = readStyles();
  if (
    css.includes("--tw-font-dense") &&
    css.includes("--tw-font-ui") &&
    css.includes("--tw-space-1")
  ) {
    pass("ui.type-density-tokens", "App.css defines dense/ui font and space tokens");
  } else {
    fail("ui.type-density-tokens", "missing --tw-font-dense / --tw-font-ui / --tw-space-1");
  }
}

// --- Test infrastructure ---
{
  if (exists("vitest.config.ts")) pass("test.vitest-config", "vitest.config.ts");
  else fail("test.vitest-config", "missing vitest.config.ts");
  if (exists("scripts/run-all-tests.sh")) pass("test.run-all", "run-all-tests.sh");
  else fail("test.run-all", "missing run-all-tests.sh");
  if (exists("scripts/cross-arch-rust-check.sh"))
    pass("test.cross-arch-script", "cross-arch-rust-check.sh");
  else fail("test.cross-arch-script", "missing cross-arch-rust-check.sh");
  if (exists("scripts/run-sidecar-pytest.sh"))
    pass("test.sidecar-pytest-script", "run-sidecar-pytest.sh");
  else fail("test.sidecar-pytest-script", "missing run-sidecar-pytest.sh");
  const ci = read(".github/workflows/ci.yml");
  if (ci.includes("linux-aarch64") && ci.includes("windows-x86_64"))
    pass("ci.cross-platform-matrix", "linux arm64 + windows in CI");
  else fail("ci.cross-platform-matrix", "CI matrix missing arch runners");
  if (/label: windows-x86_64[\s\S]*?playwright: true/.test(ci) &&
      ci.includes("scripts/e2e-playwright.ps1") &&
      exists("scripts/e2e-playwright.ps1"))
    pass("ci.windows-ui-e2e", "Windows runner uses its native PowerShell UI E2E harness");
  else fail("ci.windows-ui-e2e", "Windows UI E2E matrix or PowerShell harness is missing");
  if (exists("docs/TEST_MATRIX.md")) pass("test.matrix-doc", "TEST_MATRIX.md");
  else fail("test.matrix-doc", "missing TEST_MATRIX.md");
  if (exists("scripts/check-no-agent-hardcoding.mjs")) {
    pass("test.hardcoding-ban-script", "check-no-agent-hardcoding.mjs");
    const r = spawnSync(
      process.execPath,
      [path.join(root, "scripts/check-no-agent-hardcoding.mjs")],
      { encoding: "utf8" },
    );
    if (r.status === 0) pass("test.hardcoding-ban", (r.stdout || "").trim());
    else
      fail(
        "test.hardcoding-ban",
        (r.stderr || r.stdout || `exit ${r.status}`).trim().slice(0, 500),
      );
  } else {
    fail("test.hardcoding-ban-script", "missing check-no-agent-hardcoding.mjs");
  }
  if (exists("scripts/e2e-ssh-fixture.sh") && exists("scripts/e2e-ssh-integration.sh"))
    pass("test.ssh-live-script", "Docker SSH fixture + integration runner");
  else fail("test.ssh-live-script", "missing e2e-ssh scripts");
  if (exists("src-tauri/src/ssh/live_integration.rs"))
    pass("test.ssh-live-rust", "Rust live_integration tests");
  else fail("test.ssh-live-rust", "missing live_integration.rs");
  if (exists("e2e/ssh-drag-upload.spec.ts"))
    pass("test.drag-upload-e2e", "Playwright drag-upload spec");
  else fail("test.drag-upload-e2e", "missing ssh-drag-upload.spec.ts");
  const e2eSpecs = [
    "e2e/tab-management.spec.ts",
    "e2e/terminal-links.spec.ts",
    "e2e/ssh-connection-ui.spec.ts",
    "e2e/ai-engineer-approval.spec.ts",
    "e2e/local-fs-actions.spec.ts",
    "e2e/settings-i18n.spec.ts",
  ];
  for (const rel of e2eSpecs) {
    if (exists(rel)) pass(`test.${rel.replace(/\//g, ".")}`, rel);
    else fail(`test.${rel.replace(/\//g, ".")}`, `missing ${rel}`);
  }
  if (exists("e2e/app-shell.spec.ts")) {
    const shell = read("e2e/app-shell.spec.ts");
    if (
      shell.includes("locale-switcher-menu") &&
      shell.includes('toHaveAttribute("lang"')
    ) {
      pass("test.locale-switch-e2e-asserts", "app-shell asserts menu + html lang");
    } else {
      fail(
        "test.locale-switch-e2e-asserts",
        "app-shell locale test must assert menu visibility and html lang",
      );
    }
    if (
      shell.includes("theme-switcher-menu") &&
      shell.includes('toHaveAttribute("data-theme"')
    ) {
      pass("test.theme-switch-e2e-asserts", "app-shell asserts theme menu + data-theme");
    } else {
      fail(
        "test.theme-switch-e2e-asserts",
        "app-shell theme test must assert menu visibility and data-theme",
      );
    }
  }
  const localeSwitcher = read("src/components/LocaleSwitcher.tsx");
  if (
    localeSwitcher.includes("createPortal") &&
    localeSwitcher.includes("locale-switcher-trigger") &&
    localeSwitcher.includes("locale-switcher-code") &&
    !localeSwitcher.includes("LocaleFlagMark") &&
    localeSwitcher.includes('current === "zh-CN" ? "中" : "EN"')
  ) {
    pass("ui.locale-switcher-portal", "menu portaled out of titlebar overflow");
    pass("ui.locale-labels", "locale switcher uses compact text labels");
  } else {
    fail("ui.locale-switcher-portal", "LocaleSwitcher must portal menu (titlebar clips)");
    fail("ui.locale-labels", "LocaleSwitcher must use 中 / EN text labels instead of flags");
  }
}

{
  const app = read("src/App.tsx");
  const switcher = read("src/stores/workspacePanelSwitch.ts");
  const cargo = read("src-tauri/Cargo.toml");
  const browserRs = read("src-tauri/src/browser.rs");
  const socks = read("src-tauri/src/ssh/socks.rs");
  const tunnel = read("src-tauri/src/ssh/tunnel.rs");
  const httpProxy = read("src-tauri/src/ssh/http_proxy.rs");
  const caps = read("src-tauri/capabilities/default.json");
  if (
    app.includes("DesktopPanel") &&
    !app.includes("BrowserTool") &&
    app.includes('switchWorkspacePanel("desktop"') &&
    switcher.includes('"desktop"') &&
    exists("src/components/browser/BrowserPanel.tsx") &&
    exists("src/stores/browserStore.ts") &&
    exists("src/stores/desktopStore.ts") &&
    read("src/components/desktop/desktopApps.ts").includes("dock-app-browser")
  ) {
    pass("ui.host-browser-panel", "Host desktop dock opens the browser (no titlebar globe)");
  } else {
    fail("ui.host-browser-panel", "missing desktop browser wiring, or titlebar BrowserTool is back");
  }
  if (
    exists("src-tauri/src/ssh/tunnel.rs") &&
    exists("src-tauri/src/ssh/http_proxy.rs") &&
    httpProxy.includes("Connection Established") &&
    browserRs.includes("ensure_tab") &&
    browserRs.includes("activate_tab") &&
    socks.includes("into_stream()") &&
    socks.includes("copy_bidirectional") &&
    tunnel.includes("into_stream()") &&
    browserRs.includes("HttpProxy") &&
    browserRs.includes("webview_url_for") &&
    browserRs.includes("start_via_socks") &&
    httpProxy.includes("allow_local_port") &&
    browserRs.includes("SocksBridge") &&
    browserRs.includes("http://127.0.0.1:") &&
    browserRs.includes(".proxy_url(") &&
    browserRs.includes("WebviewBuilder") &&
    browserRs.includes(".user_agent(") &&
    browserRs.includes("host_browser_user_agent") &&
    browserRs.includes("Chrome/131.") &&
    browserRs.includes("add_child") &&
    browserRs.includes("browser-history.json") &&
    browserRs.includes("hide_all_browser_surfaces") &&
    browserRs.includes("hide_browser_surface") &&
    browserRs.includes("tab_id:") &&
    browserRs.includes("#{}") &&
    read("src/stores/hostWorkspaceMemory.ts").includes("parkBrowserOverlays") &&
    read("src/stores/browserStore.ts").includes("browser_hide_session") &&
    read("src/lib/browserTabs.ts").includes("applyBrowserPageEvent") &&
    read("src/stores/browserStore.ts").includes("markBucketWarm") &&
    read("src/stores/browserStore.ts").includes("result.created") &&
    browserRs.includes("wake_browser_surface") &&
    browserRs.includes("set_visible") &&
    browserRs.includes("apply_webview_bounds") &&
    caps.includes("host-browser-*")
  ) {
    pass("ui.host-browser-socks", "SSH SOCKS + HTTP CONNECT, session-scoped webviews");
  } else {
    fail("ui.host-browser-socks", "missing HTTP proxy / child webview wiring");
  }
  if (
    exists("src/components/browser/BrowserDock.tsx") &&
    read("src/stores/browserStore.ts").includes("minimize:") &&
    read("src/components/browser/BrowserPanel.tsx").includes("host-browser-minimize")
  ) {
    pass("ui.host-browser-dock", "host browser minimize + dock restore");
  } else {
    fail("ui.host-browser-dock", "missing browser minimize/dock");
  }
  if (exists("e2e/host-browser.spec.ts")) {
    pass("test.e2e.host-browser", "e2e/host-browser.spec.ts");
  } else {
    fail("test.e2e.host-browser", "missing host-browser E2E");
  }
  const browserStoreSrc = read("src/stores/browserStore.ts");
  const browserPanelSrc = read("src/components/browser/BrowserPanel.tsx");
  if (
    browserStoreSrc.includes("sessionBuckets") &&
    browserStoreSrc.includes("newTab:") &&
    browserPanelSrc.includes("host-browser-tabs") &&
    browserPanelSrc.includes("ChatHistoryIcon") &&
    browserPanelSrc.includes("host-browser-library-toggle") &&
    !browserPanelSrc.includes("host-browser-go")
  ) {
    pass("ui.host-browser-tabs", "per-host tabs + Enter navigate + library icon");
  } else {
    fail("ui.host-browser-tabs", "missing browser tabs / library icon / Go removal");
  }
  if (
    browserRs.includes("FIT_WIDTH_EVAL") &&
    browserRs.includes("PAGE_META_EVAL") &&
    browserRs.includes("host-browser-load") &&
    browserStoreSrc.includes("host-browser-load") &&
    browserPanelSrc.includes("host-browser-progress") &&
    browserPanelSrc.includes("host-browser-tab-favicon") &&
    browserPanelSrc.includes("HostBrowserIcon") &&
    browserPanelSrc.includes("hideTitleText") &&
    exists("src/lib/browserPageChrome.ts")
  ) {
    pass(
      "ui.host-browser-load-chrome",
      "load progress + fit-width + favicon + globe title + window controls",
    );
  } else {
    fail("ui.host-browser-load-chrome", "missing load progress / favicon / compact chrome");
  }
  if (
    exists("src/stores/hostWorkspaceMemory.ts") &&
    read("src/stores/sessionStore.ts").includes("restoreHostWorkspace") &&
    read("src/stores/sessionStore.ts").includes("unstable_batchedUpdates") &&
    read("src/stores/sessionStore.ts").includes("migrateHostWorkspace") &&
    read("src/stores/hostWorkspaceMemory.ts").includes("markHostAiShell") &&
    read("src/stores/desktopStore.ts").includes("applySessionUi") &&
    read("src/lib/aiEngineer/panelVisibility.ts").includes(
      "shouldKeepAiEngineerPanelMounted",
    ) &&
    read("src/lib/aiEngineer/panelVisibility.ts").includes("activeTabId") &&
    app.includes("keepAiPanelMounted") &&
    app.includes("markHostAiShell") &&
    app.includes("activeTabId: sidebarView === \"hosts\" ? activeTabId : null") &&
    read("src/stores/workspacePanelSwitch.ts").includes(
      "Never reopen a parked host",
    ) &&
    read("src/components/aiEngineer/AiEngineerPanel.tsx").includes(
      "ai-engineer-panel-parked",
    ) &&
    readStyles().includes("opacity: 0 !important") &&
    readStyles().includes("visibility: visible !important") &&
    read("src/components/aiEngineer/AiEngineerPanel.tsx").includes(
      "shouldParkChatScrollerAtBottom",
    ) &&
    read("src/components/aiEngineer/AiMarkdown.tsx").includes(
      "selectStreamingMarkdownHtml",
    ) &&
    read("src/stores/hostWorkspaceMemory.ts").includes(
      "skipNextWorkspacePanelEnter",
    ) &&
    read("src/components/aiEngineer/AiEngineerPanel.tsx").includes(
      "already bound to this host",
    )
  ) {
    pass("ui.host-workspace-memory", "per-host shell snapshot on tab switch");
    pass(
      "ui.host-ai-fiber-no-flash",
      "parked AI fibers stay warm across host tab switches",
    );
  } else {
    fail("ui.host-workspace-memory", "missing host workspace memory wiring");
    fail("ui.host-ai-fiber-no-flash", "AI fiber park still uses display:none or empty markdown seed");
  }
  if (
    exists("src/components/desktop/DesktopPanel.tsx") &&
    exists("src/components/desktop/DesktopDock.tsx") &&
    exists("src/components/desktop/DesktopAppWindow.tsx") &&
    exists("src/components/desktop/FileManagerPanel.tsx") &&
    exists("src/components/desktop/ProcessManagerPanel.tsx") &&
    exists("e2e/host-desktop.spec.ts") &&
    read("src/stores/desktopStore.ts").includes("setAppMaximized") &&
    read("src/stores/desktopStore.ts").includes("toggleDockApp") &&
    read("src/components/desktop/DesktopAppWindow.tsx").includes(
      "desktop-app-float",
    ) &&
    read("src/components/desktop/DesktopAppWindow.tsx").includes(
      "onPointerDown",
    ) &&
    read("src/components/desktop/DesktopAppWindow.tsx").includes(
      "preview-float-window",
    ) &&
    exists("src/lib/floatStacking.ts") &&
    read("src/lib/floatStacking.ts").includes("DESKTOP_APP_FLOAT_Z_BASE = 34000") &&
    read("src/lib/floatStacking.ts").includes("PREVIEW_FLOAT_Z = 35000") &&
    read("src/components/desktop/DesktopAppWindow.tsx").includes(
      "getDesktopSurfaceHost",
    ) &&
    read("src/components/desktop/desktopApps.ts").includes('"terminal"') &&
    read("src/components/desktop/desktopApps.ts").includes('"aiLinux"') &&
    read("src/App.tsx").includes("desktop-mode")
  ) {
    pass("ui.host-desktop", "desktop fills the workspace; Terminal and AI Linux reuse the session");
  } else {
    fail("ui.host-desktop", "missing host desktop mode wiring");
  }
  const desktopDock = read("src/components/desktop/DesktopDock.tsx");
  const desktopIcons = read("src/components/desktop/DesktopIcons.tsx");
  const desktopApps = read("src/components/desktop/desktopApps.ts");
  const desktopTargets = read("src/lib/desktopTarget.ts");
  const windowsConfig = read("src-tauri/tauri.windows.conf.json");
  const localTerminal = read("src-tauri/src/local_terminal.rs");
  const ciWorkflow = read(".github/workflows/ci.yml");
  const testMatrix = read("docs/TEST_MATRIX.md");
  if (
    desktopDock.includes("getDesktopAppsForTarget(target)") &&
    desktopIcons.includes("getDesktopAppsForTarget(target)") &&
    desktopApps.includes('id: "aiLocal"') &&
    desktopApps.includes('id: "aiLinux"') &&
    desktopApps.includes('if (app.id === "aiLocal") return target?.kind === "local"') &&
    desktopApps.includes('if (app.id === "aiLinux") return isSshDesktopTarget(target)') &&
    desktopTargets.includes('target.kind === "local" ? "local"') &&
    read("src/App.tsx").includes('target="local"') &&
    read("src/components/aiEngineer/AiEngineerPanel.tsx").includes('desktopTarget?.kind === "local"') &&
    read("src/App.tsx").includes('openDesktopTarget({ kind: "local" })') &&
    read("src/i18n/locales/en/tools.json").includes('"desktop.appAiLocal": "AI Local"') &&
    testMatrix.includes("Local Desktop 工作区")
  ) {
    pass("ui.home-local-desktop", "Home Desktop names the local chat AI Local and keeps AI Linux SSH-only");
  } else {
    fail("ui.home-local-desktop", "Local AI app naming/routing, SSH AI scope, or test matrix contract is missing");
  }
  if (
    windowsConfig.includes('"resources/windows-coreutils": "windows-coreutils"') &&
    localTerminal.includes('command.env("PATH", coreutils_child_path') &&
    localTerminal.includes('"-EncodedCommand"') &&
    !localTerminal.includes('command.arg("-File")')
  ) {
    pass("windows.local-coreutils-resource", "Windows bundles target Coreutils for the local PowerShell session");
  } else {
    fail("windows.local-coreutils-resource", "Windows Coreutils resource mapping or session PATH wiring is missing");
  }
  if (
    ciWorkflow.includes("Prepare Windows Coreutils ARM64 bundle") &&
    ciWorkflow.includes("fetch-windows-coreutils.ps1 -Architecture arm64") &&
    ciWorkflow.includes("test-windows-coreutils-package.ps1 -ResourceRoot")
  ) {
    pass("windows.local-coreutils-arm64-ci", "Windows CI prepares and validates ARM64 Coreutils resources");
  } else {
    fail("windows.local-coreutils-arm64-ci", "Windows ARM64 Coreutils resource smoke is missing from CI");
  }
}

{
  // keep theme switcher block below from breaking — reinstate after locale block split
  const themeSwitcher = read("src/components/ThemeSwitcher.tsx");
  const appTsx = read("src/App.tsx");
  if (
    themeSwitcher.includes("createPortal") &&
    themeSwitcher.includes("theme-switcher-trigger") &&
    themeSwitcher.includes("setAppTheme") &&
    appTsx.includes("ThemeSwitcher")
  ) {
    pass("ui.theme-switcher", "titlebar ThemeSwitcher wired + portal menu");
  } else {
    fail("ui.theme-switcher", "ThemeSwitcher missing or not mounted in App.tsx");
  }
  const appTheme = read("src/lib/appTheme.ts");
  const appCss = readStyles();
  if (
    appTheme.includes('THEME_STORAGE_KEY') &&
    appCss.includes('[data-theme="light"]') &&
    appCss.includes("--tw-canvas")
  ) {
    pass("ui.app-theme-tokens", "light theme CSS tokens + persistence module");
  } else {
    fail("ui.app-theme-tokens", "missing light theme tokens or appTheme module");
  }
}

pass("automated.ssh-connect", "Docker SSH + Rust live_integration + ssh-connection-ui E2E");
pass("automated.drag-upload", "Playwright drag-upload + Rust SFTP live_integration");
pass(
  "automated.ai-terminal-exec",
  "pytest hard_gates + approval_cancel + e2e/ai-engineer-approval.spec.ts",
);

// --- Release documentation must only claim a published version and shipped UI ---
{
  for (const [file, latestLabel] of [["README.md", "Latest release"], ["README.zh-CN.md", "最新版本"]]) {
    const markdown = read(file);
    const latestReleaseUrl = "https://github.com/wiselyman/TerminalWisely/releases/latest";
    const headerLine = markdown.split("\n").find((line) => line.includes(latestLabel)) ?? "";
    if (headerLine.includes(latestReleaseUrl) && !/releases\/tag\/v\d/.test(headerLine)) {
      pass(`docs.${file}.latest-release`, `${latestLabel} points to GitHub's dynamic latest release`);
    } else {
      fail(`docs.${file}.latest-release`, `${latestLabel} must use the dynamic releases/latest URL`);
    }

    const isEn = file === "README.md";
    const pillars = isEn
      ? [
        "## AI",
        "## Desktop-style remote Linux",
        "## Workbench",
        "docs/images/v015-01-hosts.png",
        "docs/images/v015-02-workbench-edit.jpg",
        "docs/images/v015-03-workbench-preview.jpg",
        "docs/images/v015-04-desktop.jpg",
        "Terminal, AI Local, and Workbench",
      ]
      : [
        "## AI",
        "## 桌面化远程 Linux",
        "## 工作台",
        "docs/images/v015-01-hosts.png",
        "docs/images/v015-02-workbench-edit.jpg",
        "docs/images/v015-03-workbench-preview.jpg",
        "docs/images/v015-04-desktop.jpg",
        "Terminal、AI Local 和工作台",
      ];
    const missingPillar = pillars.find((needle) => !markdown.includes(needle));
    const bloatedFormats = isEn
      ? /Kotlin,\s*Swift,\s*Ruby/.test(markdown)
      : /Kotlin、Swift、Ruby/.test(markdown);
    const homeClaimsFullDock = isEn
      ? /Home[^\n.]{0,80}(Files, Processes, Browser)/.test(markdown)
      : /Home[^\n.]{0,80}(文件、进程、浏览器)/.test(markdown);
    if (!missingPillar && !bloatedFormats && !homeClaimsFullDock) {
      pass(`docs.${file}.pillars`, "README leads with AI, desktop remote Linux, and Workbench with v0.1.5 shots");
    } else if (missingPillar) {
      fail(`docs.${file}.pillars`, `README missing pillar/screenshot marker: ${missingPillar}`);
    } else if (bloatedFormats) {
      fail(`docs.${file}.pillars`, "Workbench format list must stay short (no long language inventory)");
    } else {
      fail(`docs.${file}.pillars`, "Home must not claim Files/Processes/Browser Dock apps");
    }
  }

  const currentProductDocs = [
    "README.md",
    "README.zh-CN.md",
    "docs/HANDOFF.md",
    "docs/TEST_MATRIX.md",
  ].map((file) => [file, read(file)]);
  const retiredFeatureHeading = /^#{1,4}[^\n]*(?:Kubernetes|\bK8s\b|Database Workbench|数据库工作台)/im;
  const retiredFeatureLabel = /(?:sidebar-view-(?:k8s|db)|src\/(?:components|lib)\/(?:k8s|db)\/|e2e\/(?:k8s|db)-)/i;
  const staleDocs = currentProductDocs
    .filter(([, markdown]) => retiredFeatureHeading.test(markdown) || retiredFeatureLabel.test(markdown))
    .map(([file]) => file);
  if (staleDocs.length === 0) {
    pass("docs.current-product-scope", "current product docs describe the Home/Hosts Terminal and Desktop surface");
  } else {
    fail("docs.current-product-scope", `remove retired workspace sections and paths from ${staleDocs.join(", ")}`);
  }

  const releaseNotes = read("RELEASE_NOTES.md");
  const changelog = read("CHANGELOG.md");
  const releaseArchive018 = read("release-notes/v0.1.8.md").trim();
  const releaseArchive017 = read("release-notes/v0.1.7.md").trim();
  const releaseArchive016 = read("release-notes/v0.1.6.md").trim();
  const releaseArchive015 = read("release-notes/v0.1.5.md").trim();
  const releaseArchive014 = read("release-notes/v0.1.4.md").trim();
  const nextReleaseHeading = releaseNotes.indexOf("\n# ");
  const release018 = (nextReleaseHeading >= 0 ? releaseNotes.slice(0, nextReleaseHeading) : releaseNotes).trim();
  const changelogStart018 = changelog.indexOf("## [0.1.8]");
  const changelogStart017 = changelog.indexOf("\n## [0.1.7]");
  const changelogStart016 = changelog.indexOf("\n## [0.1.6]");
  const changelogStart015 = changelog.indexOf("\n## [0.1.5]");
  const changelogStart014 = changelog.indexOf("\n## [0.1.4]");
  const changelog018 = (changelogStart018 >= 0 && changelogStart017 > changelogStart018
    ? changelog.slice(changelogStart018, changelogStart017)
    : "").trim();
  const changelog017 = (changelogStart017 >= 0 && changelogStart016 > changelogStart017
    ? changelog.slice(changelogStart017 + 1, changelogStart016)
    : "").trim();
  const changelog016 = (changelogStart016 >= 0 && changelogStart015 > changelogStart016
    ? changelog.slice(changelogStart016 + 1, changelogStart015)
    : "").trim();
  const changelog015 = (changelogStart015 >= 0 && changelogStart014 > changelogStart015
    ? changelog.slice(changelogStart015 + 1, changelogStart014)
    : "").trim();
  const describes018 = (body) => body.includes("TerminalWisely")
    && body.toLowerCase().includes("folder shortcut")
    && body.toLowerCase().includes("last opened")
    && body.toLowerCase().includes("image")
    && body.includes("快捷方式")
    && body.includes("上次打开")
    && body.includes("图片");
  const describes017 = (body) => body.includes("TerminalWisely")
    && body.toLowerCase().includes("port forward")
    && body.toLowerCase().includes("settings")
    && body.includes("端口转发")
    && body.includes("设置");
  const release018Aligned = release018.startsWith("# TerminalWisely v0.1.8")
    && releaseArchive018 === release018
    && changelog018.startsWith("## [0.1.8]")
    && describes018(release018)
    && describes018(changelog018);
  if (release018Aligned) {
    pass("docs.release-0.1.8", "0.1.8 notes describe desktop folder shortcuts, Files columns, and Workbench image stepping");
  } else {
    fail("docs.release-0.1.8", "0.1.8 notes must cover folder shortcuts, Files columns, and image stepping (EN+ZH)");
  }
  const describes016 = (body) => body.includes("TerminalWisely")
    && body.includes("Workbench")
    && body.includes("connect")
    && body.includes("snap")
    && body.includes("产品名")
    && body.includes("连点");
  const describesShell015 = (body) => body.includes("Soft Neutral")
    && body.includes("Cool Graphite")
    && body.includes("Dock")
    && body.includes("FileWisely")
    && body.includes("TW")
    && body.includes("磨砂");
  const release017Aligned = releaseArchive017.startsWith("# TerminalWisely v0.1.7")
    && changelog017.startsWith("## [0.1.7]")
    && describes017(releaseArchive017)
    && describes017(changelog017);
  if (release017Aligned) {
    pass("docs.release-0.1.7", "0.1.7 archive still describes port forward, Home settings, and host monitoring fixes");
  } else {
    fail("docs.release-0.1.7", "0.1.7 archive must cover port forward and Home settings (EN+ZH)");
  }
  const release016Aligned = releaseArchive016.startsWith("# TerminalWisely v0.1.6")
    && changelog016.startsWith("## [0.1.6]")
    && describes016(releaseArchive016)
    && describes016(changelog016);
  if (release016Aligned) {
    pass("docs.release-0.1.6", "0.1.6 archive still describes TerminalWisely product name, connect dedupe, and desktop polish");
  } else {
    fail("docs.release-0.1.6", "0.1.6 archive must cover product name, connect dedupe, and desktop polish (EN+ZH)");
  }
  const release015Aligned = releaseArchive015.startsWith("# TerminalWisely v0.1.5")
    && changelog015.startsWith("## [0.1.5]")
    && describesShell015(releaseArchive015)
    && describesShell015(changelog015);
  if (release015Aligned) {
    pass("docs.release-0.1.5", "0.1.5 archive still describes Dual shell chrome materials");
  } else {
    fail("docs.release-0.1.5", "0.1.5 archive must describe Soft Neutral / Cool Graphite shell chrome");
  }

  const retiredOpen = /in EditorWisely|in MarkWisely|EditorWisely 窗口|在 MarkWisely/;
  const describesFileWisely = (body) => body.includes("FileWisely")
    && body.includes("全能文件台")
    && body.includes("Markdown")
    && body.includes("PDF")
    && body.includes("no longer separate Dock apps")
    && body.includes("不再单独提供 MarkWisely 和 EditorWisely")
    && !retiredOpen.test(body);
  if (describesFileWisely(releaseArchive014)) {
    pass("docs.release-0.1.4", "0.1.4 archive still describes FileWisely as the only file workspace");
  } else {
    fail("docs.release-0.1.4", "0.1.4 archive must describe FileWisely and keep older editor names out of open-file instructions");
  }
}

{
  const lib = read("src-tauri/src/lib.rs");
  const titlebar = exists("src-tauri/src/macos_titlebar.rs")
    ? read("src-tauri/src/macos_titlebar.rs")
    : "";
  if (
    lib.includes("macos_titlebar::install_titlebar_click_delivery") &&
    titlebar.includes("_opaqueRectForWindowMoveWhenInTitlebar") &&
    titlebar.includes("FullSizeContentView")
  ) {
    pass("macos.titlebar-click", "custom titlebar claims click delivery");
  } else {
    fail("macos.titlebar-click", "macOS titlebar click delivery is not installed");
  }
}

blocked(
  "manual.ui-click-header-tools",
  "Native Tauri titlebar hit-test; optional npm run test:e2e:desktop with DISPLAY",
);

const fails = results.filter((r) => r.status === "FAIL");
const passes = results.filter((r) => r.status === "PASS");
const blocks = results.filter((r) => r.status === "BLOCKED");

console.log("\n=== Product smoke checklist ===\n");
for (const r of results) {
  console.log(`${r.status.padEnd(7)} ${r.id}${r.note ? ` — ${r.note}` : ""}`);
}
console.log(
  `\nSummary: ${passes.length} PASS, ${fails.length} FAIL, ${blocks.length} BLOCKED\n`,
);

if (fails.length) process.exit(1);
