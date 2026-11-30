# FileWisely 0.1.4 发布说明对齐 Implementation Plan

> **For agentic workers:** 按任务逐项执行，每项先写会失败的测试。不把计划或实现交给 Codex 审查。

**Goal:** 让 0.1.4 的发布说明描述已经交付的 FileWisely，不再把 EditorWisely 或 MarkWisely 写成打开文件的入口。

**Architecture:** 只改三份发布文案和一条静态检查。`RELEASE_NOTES.md` 的 0.1.4 段落是正文，`release-notes/v0.1.4.md` 与它逐字相同，`CHANGELOG.md` 的 `[0.1.4]` 段是同一事实的短摘要。0.1.3 及更早的历史段落保持原样。

**Tech Stack:** Markdown、`scripts/smoke-product-checklist.mjs`。

## Global Constraints

- 不打 `v0.1.4` tag，不推送，不改版本号。发版仍按 `BUILD.md`，等发布说明对齐之后另行执行。
- 不改产品源码、Dock 注册或编辑器行为。
- 不把 EditorWisely、MarkWisely 写成 0.1.4 里打开文件的窗口；这两个名字只允许出现在「不再作为独立入口」这一句。
- 0.1.3 及更早的 `RELEASE_NOTES.md`、`CHANGELOG.md` 段落不改。
- 只在 `main` 提交本次计划、检查和发布文案。不提交工作区里原有的未跟踪文件。
- 完成前跑 `node scripts/check-no-agent-hardcoding.mjs` 和 `./scripts/run-all-tests.sh`。

## 要保住的旧行为

- `RELEASE_NOTES.md` 里 `# TerminalWisely v0.1.3` 及其后的 0.1.3 英文和中文段落保持原文。
- `CHANGELOG.md` 从 `## [0.1.3]` 到文末保持原文。
- README 顶部仍指向 `https://github.com/wiselyman/TerminalWisely/releases/latest`，版本号仍是 `0.1.4`。
- `package.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml` 的版本仍是 `0.1.4`，产品名仍是 FileWisely。

## 架构

- `scripts/smoke-product-checklist.mjs`：在现有 release documentation 检查块里增加 `docs.release-0.1.4`。它只读取 `RELEASE_NOTES.md` 第一个标题到下一个一级标题、`CHANGELOG.md` 的 `[0.1.4]` 到 `[0.1.3]`，以及整个 `release-notes/v0.1.4.md`。
- `RELEASE_NOTES.md`：替换 0.1.4 段落。
- `release-notes/v0.1.4.md`：与 `RELEASE_NOTES.md` 的 0.1.4 段落逐字相同，含首尾空白以外的全部内容。
- `CHANGELOG.md`：只替换 `[0.1.4]` 段，日期改为 `2026-11-30`。
- `docs/TEST_MATRIX.md`：FileWisely 行的 smoke 列加上 `docs.release-0.1.4`。

## 设计

用户读到的 0.1.4 说明是：FileWisely（全能文件台）是 Home 与 SSH Desktop 上唯一的文件工作台。Markdown、文本、源码、PDF 和图片在同一个窗口、同一排标签里打开。目录树显示完整文件名、可调整并记住宽度，并跟随当前文件。欢迎页一次打开任意支持的文件。本机文件走 Home，远程文件走已经连接的 SSH 会话。英文写明 “MarkWisely and EditorWisely are no longer separate Dock apps.” 中文写明 “Dock 不再单独提供 MarkWisely 和 EditorWisely。”

## Tasks

### Task 1：发布说明与静态检查

**Files:** `scripts/smoke-product-checklist.mjs`、`RELEASE_NOTES.md`、`release-notes/v0.1.4.md`、`CHANGELOG.md`、`docs/TEST_MATRIX.md`。

- [x] 在 smoke 中加入 `docs.release-0.1.4`：三份 0.1.4 文案都包含 `FileWisely`、`全能文件台`、`Markdown`、`PDF`，并包含 “no longer separate Dock apps” 与 “不再单独提供 MarkWisely 和 EditorWisely”；归档文件与 `RELEASE_NOTES.md` 的 0.1.4 段落逐字相同；这些段落不包含 `in EditorWisely`、`in MarkWisely`、`EditorWisely 窗口`、`在 MarkWisely`。运行 `npm run test:smoke`，看到 `docs.release-0.1.4` FAIL。
- [x] 按设计改写三份文案，并在 `docs/TEST_MATRIX.md` 的 FileWisely 行记下该 smoke id。再跑 `npm run test:smoke`，看到 PASS。
- [x] 跑 `node scripts/check-no-agent-hardcoding.mjs` 和 `./scripts/run-all-tests.sh`。
- [x] 只提交上述文件和本计划。不打 tag，不推送。
