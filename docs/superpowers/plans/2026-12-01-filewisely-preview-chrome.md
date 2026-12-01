# FileWisely preview chrome · fullscreen · Workbench glyph

> **For agentic workers:** implement task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 预览加载句好看并居中；全屏贴底；Excel 铺满内容区；Workbench 图标不再像视频。

**Architecture:** 加载句仍用 `empty-state` 与现有 `--tw-*`，只改内容区里的排版。全屏贴底修 Dock 在 `has-maximized-app` 时仍占位的边距。Excel 让 `.vue-office-excel` 铺满并在尺寸变化时 `reRender`。Workbench 只改 `FileWiselyIcon` 路径。

**Tech Stack:** React CSS、Vitest、`@js-preview/excel`、现有 Dock SVG。

## Global Constraints

- 不提交、不推送、不改 git config。不 Cursor 署名。
- 不改内部 `filewisely` 标识、test id、文件名。
- 不杀 1420。全量用 `E2E_PREVIEW_PORT=1421`。
- 不为单个文件名特判。

## 要保住的旧行为

- 预览状态句仍用 `empty-state` 与 `fileWisely.loadingPreview` / `waitingPreview` / `unsupportedPreview`。顶层 `.filewisely-message` 仍左对齐，不整页居中大字。
- 全屏后 Dock 仍可从底边唤出；Files 全屏贴底的既有 E2E 仍过。
- Excel 仍走 `@js-preview/excel`，仍有工作表页签。
- Dock 仍只有一个 `filewisely`；可见名仍是 Workbench / 工作台；AI 星芒不动。

## 架构

- 加载句：`FileWiselyWindow.css` 给内容区里的 `.empty-state` 加居中与内边距；`chromeContract.test.ts` 区分顶层 message 与内容区状态。
- 全屏贴底：`desktop.css` 在 `has-maximized-app` 时 Dock `margin: 0`；必要时补 FileWisely 全屏贴底断言。
- Excel：`FileWiselyWindow.css` 让 `.vue-office-excel` / `.vue-office-excel-main` / `.x-spreadsheet` 宽高 100%；`officeRender.ts` 在宿主 `ResizeObserver` 上调用 `xs.reRender()`。
- 图标：`WorkspaceToolIcons.tsx` 的 `FileWiselyIcon` 改为折角页 + 花括号；`dockGlyphs.test.ts` 禁止播放三角。

## 设计

- 加载句：内容区垂直水平居中，`--tw-fg-muted`，内边距约 24×16，不新 token。
- 全屏：窗口贴齐桌面舞台底边，不露壁纸条。
- Excel：表格画布随内容区变大，全屏后铺满右侧预览区。
- Workbench：白描边折角页，页内一对花括号；无三角、无胶片、无屏幕框。

---

### Task 1: 加载句与 Workbench 图标

**Files:** `chromeContract.test.ts`, `dockGlyphs.test.ts`, `FileWiselyWindow.css`, `WorkspaceToolIcons.tsx`

- [ ] 失败测试：内容区 `.empty-state` 居中；图标无 play path、有花括号
- [ ] 实现：CSS + SVG
- [ ] 本层测试通过

### Task 2: 全屏贴底与 Excel 铺满

**Files:** `desktop.css`, `FileWiselyWindow.css`, `officeRender.ts`, `officePackage.test.ts` / slide layout 相关断言, `fileWiselySlideLayout` 或新建 sheet 布局断言

- [ ] 失败测试：maximized dock margin 0；sheet 包装节点 height 100%；render 后有 resize → reRender 接线
- [ ] 实现
- [ ] 本层测试通过

### Task 3: 回归

- [ ] `node scripts/check-no-agent-hardcoding.mjs`
- [ ] `E2E_PREVIEW_PORT=1421 ./scripts/run-all-tests.sh`
