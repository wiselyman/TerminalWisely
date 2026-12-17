# Home 本机运维工作面与侧栏 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 绑定本机运维时左栏是命令面且 native 网页不闪；Home 项目列表与 Hosts 同一套行。

**Architecture:** `homeNativeBrowserShouldShow` 统一是否露出子 WebView。`bind` 立刻切工作面。`apply_webview_bounds` 不再每次 zoom。侧栏项目行只渲染 `EntityRow`。

**Tech Stack:** TypeScript Vitest、Playwright、Rust `#[cfg(test)]`、现有 `Modal` / `EntityRow` / `--tw-*`。

## 要保住的旧行为

- 未绑定 Home 仍有网页 / 命令 / 文件页签；点网页页签仍露出工作面浏览器。
- 绑定网页项目仍打开入口 URL，无「打开」按钮、无工作面页签。
- Hosts / K8s / 数据库侧栏仍用 `EntityListView` + `EntityRow`；分组、拖拽、加号不变。
- 标题栏 Home 加号仍是新建项目。

## 架构

| 落点 | 职责 |
|------|------|
| `src/lib/aiEngineer/homeNativeBrowser.ts` | 是否显示 native 网页：仅工作面为 web 且（未绑定或绑定网页项目） |
| `operationProjectStore.bind` | 立刻 `setKind(primaryWorkSurface)`；非 web 则 `setNativeVisible(false)` |
| `hideHomeBrowserWhileModal` | 关对话框只在 `homeNativeBrowserShouldShow` 时再显示 |
| `HomeWorkspace` HomeWebSurface | 尺寸变化只 `syncBounds`，不反复 `setNativeVisible(true)` |
| `src-tauri/src/browser.rs` `apply_webview_bounds` | 不再每次 `FIT_WIDTH_EVAL`（load finished 仍 fit 一次） |
| `ConnectionPanel` Home 列表 | `renderItem` 直接 `EntityRow`，带编辑/删除，不包额外 `div`、不嵌任务 `ul` |

## 设计

- 新建或点「运维地」：左栏立即是命令空状态（`home-work-command-empty`），看不到登录页，也不闪一下网页。
- 网页项目仍看系统页。对话框打开时网页让路；关掉后仅网页项目把网页请回来。
- 左侧项目行：拖动手柄 + 图标 + 名称 · 类型，悬停编辑/删除，选中一条强调边。与 Hosts 同一套 `saved-item-compact`。已确认任务仍在项目对话框里，不塞进行下方。

### Task 1: native 网页只在该露的时候露

- [ ] 失败测试：`homeNativeBrowserShouldShow` 对 local_ops / files 为 false；关 Modal 在 command 面不 `setNativeVisible(true)`；`bind(local_ops)` 把 work surface 设成 command。
- [ ] 实现 helper、`bind`、Modal 恢复、HomeWebSurface 不再每次 show。
- [ ] 测绿。

### Task 2: 尺寸同步不再 zoom 闪屏

- [ ] 失败测试：`apply_webview_bounds` 源码不含 `FIT_WIDTH_EVAL`。
- [ ] 从 bounds 路径去掉 fit；load finished 保留。
- [ ] 测绿。

### Task 3: 侧栏行对齐 Hosts

- [ ] 失败测试：`ConnectionPanel` 项目 `renderItem` 不含 `operation-project-task-list`，含 `saved-item-action`；e2e 新建本机运维后可见 `home-work-command-empty`、没有 `home-work-web`。
- [ ] 直接渲染 `EntityRow` + 编辑删除。
- [ ] 测绿。
