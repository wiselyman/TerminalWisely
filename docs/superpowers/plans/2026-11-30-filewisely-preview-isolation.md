# FileWisely 预览按主机会话隔离

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一台桌面上选择或预览文件时，另一台桌面的预览区、选中行、加载文案和错误保持不动。状态句改用现有 empty-state，压缩包仍走现有列表预览。

**Architecture:** FileWisely 窗口只有一个实例，`target` 随桌面切换。把当前路径、欢迎页工具和按路径探测的字节数放进以 `desktopTargetKey` 为键的内存。远程预览只按 `sessionId::path` 取自己的页签。压缩包继续由现有 `preview_open` 得到本地缓存，再交给已有的 OFV `archivePlugin` 列内容。

**Tech Stack:** React、Zustand、Vitest、Playwright、现有 `--tw-*` 与 `empty-state`。

## Global Constraints

- 不提交、不推送、不打标签、不改 git config，不加 Cursor 署名。
- 不改 `*.plan.md`，不跑 `scripts/generate-i18n-locales.mjs`。
- 不改文件类型图标相关文件，不恢复手绘图标，不删 `data-file-icon`。
- 不新增 CSS token，不用内联颜色，不用整行蓝色主按钮。
- 不调用 LibreOffice，不解密 Kindle，不另开 SSH。
- 不把 zip 特判成新的压缩包浏览器。不新增任务特判、软件白名单或场景正则黑名单。
- 本轮不提交。

## 要保住的旧行为

- 文件夹单击仍只展开或收起，不打开预览。
- 文本、Markdown 页签、手动保存、脚本运行按钮、目录树重新读取、EPUB 与 Office 阅读保持原路径。
- 远程 PDF、图片仍只出现在 FileWisely 文档区，不抬起底部预览条。
- `.zip`、`.tar`、`.7z` 等仍是 `preview`，不是 `unsupported`。远程打开仍调用当前会话的 `preview_open`，缓存就绪后仍用 OFV 列压缩包内容，不解压。
- `.deb` 这类未知且超过明文上限的文件仍显示「暂不支持预览此文件类型。」
- 同一台桌面上已打开的编辑文档，切走再回来仍是那一份，不串到另一台主机。

## 架构

- 新的纯函数在 `src/lib/fileWiselyPreviewSlot.ts`。键是 `desktopTargetKey`（`local` 或 `ssh:<sessionId>`）。值是该桌面的 `activePath`、`welcomeTool`、`textBytesByPath`。
- `FileWiselyWindow` 用这份内存替换单个 `useState` 的 `activePath` / `welcomeTool` / `textBytesByPath`。预览页签表本来就按目标分。远程页签用 `previewTabId(sessionId, path)` 查找，不读全局 `activeTabId`。
- `fileWiselyViewForPath` 与 Rust `preview_open` 的类型判断不动。压缩包列表仍是 `OfvReadonlyPreview` 里的 `archivePlugin`。
- 状态句只改 class 和 `FileWiselyWindow.css` 里 `.filewisely-message` 的布局，复用 `App.css` 的 `.empty-state`。

## 设计

- 点击路径不变：目录树里点文件，内容区只反映当前 `DesktopTarget`。
- 切到另一台已打开 FileWisely 的桌面时，内容区仍是那台自己的欢迎页或自己上次打开的文件。选中行只高亮本机路径。
- 本机正在等远程缓存时，状态句用 `empty-state`，靠左、弱化，不铺满居中。另一台不出现这句。
- 压缩包缓存到达后，内容区是现有 OFV 预览，而不是「Waiting for preview data…」或「This file type cannot be previewed.」
- 未知类型仍用同一句不支持预览的文案，但套 `empty-state`。加载和错误句同样用这个 class，避免同一块区域两套字号。

## 任务

### Task 1: 按桌面记住预览目标

**Files:**
- Create: `src/lib/fileWiselyPreviewSlot.ts`
- Test: `src/lib/fileWiselyPreviewSlot.test.ts`
- Modify: `src/components/desktop/FileWiselyWindow.tsx`

- [ ] **Step 1: 写会失败的测试**

两台主机（以及 `local`）各自记住路径和字节数。同一路径在另一台没有记录。窗口源码不再使用单个 `activePath` state。

- [ ] **Step 2: 跑测试，确认失败**

Run: `npx vitest run src/lib/fileWiselyPreviewSlot.test.ts src/lib/chromeContract.test.ts`

Expected: 模块不存在，或窗口仍是单个 `activePath` state。

- [ ] **Step 3: 最小实现**

`fileWiselyPreviewBase` 在键不存在时用该桌面自己的初始路径，存在时忽略别的桌面传入的初始值。`withFileWiselyPreviewMemory` 只改一个键。`fileWiselyRemoteTab` 只用 `previewTabId`。窗口所有 `setActivePath` / `setWelcomeTool` / `setTextBytesByPath` 改走这两个函数，并带上当前 `desktopTargetKey`。跟随编辑器路径的 effect 按目标记 previous，避免把上一台的路径当成这一台的变化。

### Task 2: 状态句用 empty-state

**Files:**
- Test: `src/lib/chromeContract.test.ts`
- Modify: `src/components/desktop/FileWiselyWindow.tsx`
- Modify: `src/components/desktop/FileWiselyDocumentPreview.tsx`
- Modify: `src/components/preview/KindleBookPreview.tsx`
- Modify: `src/components/desktop/FileWiselyWindow.css`

- [ ] **Step 1: 断言失败**

状态节点带 `empty-state`。`.filewisely-message` 不含 `place-items: center`、`text-align: center`、`justify-content: center`。

- [ ] **Step 2: 看到失败后再改样式**

`fileWisely.waitingPreview`、`fileWisely.unsupportedPreview`，以及同一预览区的加载和错误句，使用 `empty-state`。`.filewisely-message` 从撑满预览面的规则里拆出，`flex: 0 1 auto`、`align-self: flex-start`、`padding: 12px 16px`。不新增 token。

### Task 3: 压缩包仍列出内容，两台桌面互不看见

**Files:**
- Modify: `src/e2e/tauriCoreMock.ts`（只让 archive 扩展名像现有 PDF/图片一样返回 `kind: "archive"` 和 `local_cache_path`）
- Modify: `e2e/host-desktop.spec.ts`（只加预览隔离用例）
- Modify: `docs/TEST_MATRIX.md` 的 FileWisely 行

- [ ] **Step 1: 用例**

主机 1 和主机 2 都打开 FileWisely 后，在主机 1 点 `bundle.zip`。主机 2 仍是欢迎页，zip 行没有 `is-active`，不出现等待句或不支持句。回到主机 1，zip 仍选中，内容区 `data-file-kind="preview"`，没有等待句。再点 `.deb` 后切到主机 2，主机 2 不出现不支持句。

- [ ] **Step 2: 不新写压缩包浏览器**

产品侧仍是 `fileWiselyViewForPath` → `preview` → 当前会话 `openPreview` → `OfvReadonlyPreview`。E2E mock 与 Rust 一样为压缩包提供缓存路径，避免 mock 把 zip 当成没有缓存的文本从而停在等待句。

### Task 4: 验证

- [ ] `npx vitest run src/lib/fileWiselyPreviewSlot.test.ts src/lib/chromeContract.test.ts`
- [ ] `node scripts/check-no-agent-hardcoding.mjs`
- [ ] `E2E_PREVIEW_PORT=1421 ./scripts/run-all-tests.sh`（不碰 1420）
