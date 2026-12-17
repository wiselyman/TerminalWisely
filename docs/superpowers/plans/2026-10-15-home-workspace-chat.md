# Home 工作面 + 聊天 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home 整页左右分栏：左工作面（网页 / 命令 / 文件一起上），右聊天；代理网页操作落在左面，少弹系统浏览器窗。

**Architecture:** 新 `homeWorkSurfaceStore` 管表面与钉住。网页复用 host browser 的子 WebView，但 `session_id=local` 且不走 SSH SOCKS。命令表面绑本机 `terminal_exec` 输出。文件表面只读预览本地路径。Sidecar 增加 Home 网页工具并提示优先用工作面。

**Tech Stack:** React、Zustand、Tauri `browser.rs`、sidecar prompts/tools、Vitest、pytest、Playwright。

## Global Constraints

- 不嵌真 Chrome / CEF；不做 Home 与 SSH 页签同构。
- 远程主机 Browser / 终端不变。
- UI 复用 `--tw-*`、`k8s-detail-tabs` 高度、`empty-state`。

---

## 要保住的旧行为

- Home 仍是 `LOCAL_CHAT_SESSION`，打开不发起 SSH；无收起按钮。
- 主机侧栏聊天、主机 SOCKS Browser、终端页签不变。
- 右侧仍有执行卡片、批准、停止、MCP 图标入口。
- Playwright / chrome-webmcp 仍可登记；有 Home 网页工具时优先用工作面。

## 架构

| 文件 | 职责 |
|------|------|
| `src/stores/homeWorkSurfaceStore.ts` | 表面种类、钉住、网页 URL、命令快照、文件 path |
| `src/components/home/HomeWorkspace.tsx` | 左右分栏 + 表面页签 |
| `src/App.tsx` | Home 挂 `HomeWorkspace` 而非仅聊天 |
| `src-tauri/src/browser.rs` | `ensure_local`：无 SOCKS 子 WebView |
| Sidecar tools + `prompts.py` | `home_browser_*`；提示优先工作面 |
| 测试 | vitest store；Rust local ensure；pytest 提示；e2e 三表面 |

## 设计

- 左约 55% / 右约 45%，可拖。页签：网页、命令、文件 + 钉住。
- 未钉住：网页工具 → 网页；terminal_exec → 命令；本地文件预览路径 → 文件。
- 空状态 `empty-state`。

### Task 1: 工作面 store + 分栏壳

- [x] 失败测试：表面切换与钉住；e2e 见左槽右聊天与三页签。
- [x] 实现 store 与 `HomeWorkspace`。

### Task 2: 命令与文件表面

- [x] 失败测试：命令表面展示最近本机输出；文件表面展示 path 内容。
- [x] 接到 AI 消息流与本地文件读取。

### Task 3: 本机网页 + agent 工具与提示

- [x] 失败测试：local browser ensure 无 SSH；本机提示含工作面优先句。
- [x] `ensure_local` + Home 网页工具 + 提示。
