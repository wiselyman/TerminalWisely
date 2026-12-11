# Workbench UI branding（去掉用户可见 FileWisely）

**Goal:** 用户可见文案统一为 Workbench / 工作台；安装包内部名仍可 FileWisely。

## 要保住的旧行为

- Dock / 窗口标题仍用 `desktop.appFileWisely` → Workbench / 工作台。
- `package.json` / `tauri.conf.json` 的 `productName` 仍为 `FileWisely`（安装与进程名）。
- 内部模块名、testid、`appId: "filewisely"` 不改。

## 架构

- i18n：`tools.json` / `welcome.json` / `shell.json` 用户可见 FileWisely/全能文件台 → Workbench/工作台。
- `EditorWiselyWindow.tsx` 硬编码标题改为 `t("desktop.appFileWisely")`。
- 契约：`dockGlyphs.test.ts`、`smoke-product-checklist.mjs`。

## 设计

- 「Open with FileWisely」→「Open with Workbench」；中文「用全能文件台打开」→「用工作台打开」。
- 欢迎页 / 更新提示 / AI 提示中的产品称呼与工作台一致。
