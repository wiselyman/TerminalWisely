# Dock glyphs and Workbench label Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the AI dock chat bubble with a four-point sparkle and the FileWisely dock glyph with a page-plus-play mark, and show the dock label and window title as English "Workbench" / Chinese 「工作台」.

**Architecture:** Dock and desktop icons already share `DESKTOP_APPS` in `src/components/desktop/desktopApps.ts`. The AI dock tiles switch to a new `AiSparkleIcon` in `src/components/WorkspaceToolIcons.tsx`. `AiEngineerIcon` stays the sidebar chat bubble. `FileWiselyIcon` keeps its function name and becomes a page with a play triangle. The visible name stays on the existing i18n key `desktop.appFileWisely`, which the dock, desktop icon, and `FileWiselyWindow` title already read. No new tile, token, CSS class, test id, or dock app.

**Tech Stack:** React SVG icons, Vitest, existing `tools.json` locales, Playwright visual baselines.

## Global Constraints

- Do not commit, push, tag, or change git config. No Cursor authorship.
- Do not edit `*.plan.md`. Do not run `scripts/generate-i18n-locales.mjs`.
- Change the visible dock/window label only in `src/i18n/locales/en/tools.json` and `src/i18n/locales/zh-CN/tools.json`. No other locale file contains `desktop.appFileWisely`.
- Do not rename internal identifiers, test ids, filenames, CSS classes, or the string `filewisely` in code.
- Do not touch `src/components/LocalFsIcons.tsx`, `src/components/FileTypeIcon.tsx`, `src/lib/fileTypeIcon.ts`, `src/lib/fileTypeIconData.json`, tab-strip markup, or office preview components.
- Do not add a second dock app. Keep dock order and click targets.
- Glyphs use `currentColor` on the existing purple (`is-aiLinux` / `is-aiLocal`) and blue (`is-filewisely`) tiles. No new color tokens and no CSS change.
- Do not kill port 1420. Full suite uses `E2E_PREVIEW_PORT=1421`.
- This session does not commit.

## 要保住的旧行为

- 本机 Dock 仍是 `terminal`、`aiLocal`、`filewisely`。SSH Dock 仍是 `files`、`processes`、`browser`、`terminal`、`aiLinux`、`filewisely`。`filewisely` 仍是唯一的文件工作台入口，`data-testid` 仍是 `dock-app-filewisely`、`dock-app-ai-linux`、`dock-app-ai-local`。
- 点击 Dock 仍调用 `toggleDockApp`。窗口标题仍走 `title={t("desktop.appFileWisely")}`。
- 侧栏 AI 工具仍用聊天气泡 `AiEngineerIcon`，不改成星芒。
- 磁贴仍是现有圆角方块：AI 紫、工作台蓝。不改 `desktop.css`。
- 安装包名、Tauri 窗口名、欢迎页 `productName`、`editor.openWith` 仍是 FileWisely / 全能文件台。

## 架构

- 图形：`src/components/WorkspaceToolIcons.tsx` 新增 `AiSparkleIcon`，改 `FileWiselyIcon` 的路径。不改函数名 `FileWiselyIcon`。
- 接线：`src/components/desktop/desktopApps.ts` 里 `aiLocal` 与 `aiLinux` 改用 `AiSparkleIcon`。`filewisely` 仍用 `FileWiselyIcon` 和 `labelKey: "desktop.appFileWisely"`。
- 文案：只改 `desktop.appFileWisely` 的英文和中文值。窗口标题、Dock 提示、桌面图标标签、嵌入欢迎页标题共用这个键，会一起变成 Workbench / 工作台。
- 测试：`src/components/desktop/dockGlyphs.test.ts`。既有冒烟和 E2E 里对可见标题 "FileWisely" 的断言改成 "Workbench"。不改 CSS，所以不改 `chromeContract.test.ts`。

## 设计

- 复用现有 Dock：`.host-desktop-glyph` 圆角方块，图标 26px，`currentColor` 白线/白填充。
- AI Linux（以及同一套图形的本机 AI Dock）是一枚实心四点星，不是聊天气泡，也不是多颗小火花。
- 工作台是一枚折角页面，页面里是一对描边花括号，表示查看文件和编译构建。不用播放三角、胶片框或屏幕。线宽与文件夹、终端、地球图标一样，是 `currentColor` 描边。
- Dock 悬停名和窗口标题：英文 Workbench，中文 工作台。

---

### Task 1: Dock glyph and visible label

**Files:**
- Test: `src/components/desktop/dockGlyphs.test.ts`
- Modify: `src/components/WorkspaceToolIcons.tsx`
- Modify: `src/components/desktop/desktopApps.ts`
- Modify: `src/i18n/locales/en/tools.json`
- Modify: `src/i18n/locales/zh-CN/tools.json`
- Modify: `scripts/smoke-product-checklist.mjs` (dock label expectation only)
- Modify: `e2e/host-desktop.spec.ts` and `e2e/home-local-terminal-chat.spec.ts` visible title/label assertions only

**Interfaces:**
- Consumes: `getDesktopAppsForTarget`, `FileWiselyIcon`, `AiEngineerIcon`, `desktop.appFileWisely`
- Produces: `AiSparkleIcon(): JSX.Element` — one filled four-point sparkle path. Dock `aiLinux` and `aiLocal` use it. `FileWiselyIcon` draws the page plus play triangle.

- [ ] **Step 1: Write the failing test**

Create `src/components/desktop/dockGlyphs.test.ts` that renders the dock icons and reads the locale files. It expects:

- AI dock markup contains `m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z` and does not contain the chat path `M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z`.
- Sidebar `AiEngineerIcon` still contains that chat path.
- Workbench markup contains `M6 3h8l4 4v14H6z`, `M14 3v4h4`, and `M8.6 11.2v6.8l5.8-3.4z`, and does not contain `M8 12h8` or `<circle`.
- `desktop.appFileWisely` is `Workbench` and `工作台`.
- `editor.openWith` and welcome `productName` stay FileWisely / 全能文件台.
- Dock ids, test ids, and `title={t("desktop.appFileWisely")}` stay.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/desktop/dockGlyphs.test.ts`

Expected: FAIL because the dock glyph is still the chat bubble, the workbench glyph is still the lined page with a circle, and the label is still FileWisely / 全能文件台.

- [ ] **Step 3: Write minimal implementation**

`AiSparkleIcon` is one filled path, `fill="currentColor"` `stroke="none"`, using the sparkle `d` above.

`FileWiselyIcon` uses `iconProps` and:

```tsx
<path d="M6 3h8l4 4v14H6z" />
<path d="M14 3v4h4" />
<path d="M8.6 11.2v6.8l5.8-3.4z" fill="currentColor" stroke="none" />
```

`desktopApps.ts`: `aiLocal` and `aiLinux` use `AiSparkleIcon`.

Locale values: en `Workbench`, zh-CN `工作台`.

Smoke: package, Tauri, and welcome product names stay FileWisely / 全能文件台; `desktop.appFileWisely` expects Workbench / 工作台.

E2E visible title and desktop icon label expectations change from `FileWisely` to `Workbench`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/desktop/dockGlyphs.test.ts`

Expected: PASS

- [ ] **Step 5: Do not commit**

User forbade commits in this session.

### Task 2: Full suite and dock snapshots

- [ ] **Step 1: Hardcoding check**

Run: `node scripts/check-no-agent-hardcoding.mjs`

Expected: PASS

- [ ] **Step 2: Full suite**

Run: `E2E_PREVIEW_PORT=1421 ./scripts/run-all-tests.sh`

Do not kill port 1420.

- [ ] **Step 3: Snapshots**

If `hosts-*.png` or `local-files-*.png` fail only because the AI sparkle, the workbench page-plus-play glyph, and the Workbench label changed, update those snapshots. Do not update unrelated snapshots.
