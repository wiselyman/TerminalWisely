# FileWisely 压缩包预览与 Saved 按钮

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复 SSH 下 tar.gz 永久卡在 Waiting、补齐压缩包内文件预览能力，并去掉编辑器 Saved 文案、改用保存按钮 dirty 色区分。

**Architecture:** SSH 预览页签激活时确保 `openPreview`；无缓存时显示 loading 而非 waiting；拒绝时清 Workbench 页签。OFV 增加 `textPlugin`。EditorWisely 保存钮用 `preview-toolbar-icon-primary.dirty`。

**Tech Stack:** React, Zustand previewStore, @open-file-viewer, Vitest, Playwright

## Global Constraints

- 只在 `main` 开发；不做任务特判 / capabilities 白名单。
- 先失败测试，再最少实现；完成前 `./scripts/run-all-tests.sh` 全绿。

---

## 要保住的旧行为

- 本机打开 `*.zip` / `*.tar.gz`：有路径即进 OFV 归档列表，不出现 `Waiting for preview data…`。
- SSH 首次点 `bundle.zip`：仍走 `openPreview` → `local_cache_path` → OFV；E2E 隔离用例继续无等待句。
- 文本页签仍用 EditorWisely；脏文件页签名仍带 `●`；`Cmd/Ctrl+S` 仍能保存。
- 不改 `capabilities.yaml`、不做任务特判黑名单。

## 架构

- `FileWiselyWindow.tsx` — `activateFileTab` / `openPath`：SSH 缺缓存重调 `openPreview`；reject 清 Workbench 预览页签。
- `FileWiselyDocumentPreview.tsx` — SSH 无有效缓存时 loading，不用 waiting。
- `fileWiselyRemotePreview.ts` — `needsFileWiselyRemotePreview` 判定。
- `OfvReadonlyPreview.tsx` — `textPlugin`。
- `EditorWiselyWindow.tsx` — 去掉 Saved/Unsaved 文案；保存钮 dirty 色。

## 设计

1. **tar.gz Waiting：** SSH 且无 cachePath、非 loading、非 error 时显示 loading 并触发 `openPreview`；reject 时关掉预览页签。
2. **包内预览：** OFV 插件含 `textPlugin`，成员内嵌只读预览。
3. **Saved：** 工具栏不渲染 saved/unsaved；干净=disabled 中性色，脏=`preview-toolbar-icon-primary dirty`。

## 任务

### Task 1: SSH 归档不再永久 Waiting

- [ ] 失败测试：`needsFileWiselyRemotePreview` + DocumentPreview 不用 waiting
- [ ] 实现 ensure / loading / reject 清页签
- [ ] 本层测试通过

### Task 2: 压缩包内预览对齐

- [ ] 失败测试：OfvReadonlyPreview 含 textPlugin
- [ ] 实现 + smoke
- [ ] 本层测试通过

### Task 3: Saved → 保存钮颜色

- [ ] 失败测试：无 editor.saved 展示；dirty class；E2E testid
- [ ] 实现
- [ ] 本层测试通过

### Task 4: 全量验证

- [ ] `./scripts/run-all-tests.sh`
