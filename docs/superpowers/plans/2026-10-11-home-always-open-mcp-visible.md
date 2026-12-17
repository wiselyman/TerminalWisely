# Home 不收起，MCP 目录在 Home 可见 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home 本机聊天不能被收成空白工作区；MCP 目录从 Home 聊天直接打开，仍走现有设置对话框。

**Architecture:** Home 面板不再渲染侧栏收起按钮。收起本地会话是空操作。Home 面板 CSS 强制 `transform: none`，避免 `workspace-panel-exiting` 把整页滑出屏幕。Home 头部按钮调用 `openAppSettings("mcp")`，设置对话框滚到已有 MCP 目录。

**Tech Stack:** React, Vitest, Playwright, existing Modal / `find-panel-run` / `user_mcp` catalog.

## Global Constraints

- 不新增本地 PTY，不改远程 `exec_command_capture`。
- 安装仍只把说明发到 Home 聊天，按钮不跑 npm/uvx。
- 不在 agent 提示里点名具体软件。
- 界面复用现有设置 Modal 和 `find-panel-run`，不新开 token。

---

## 要保住的旧行为

- 主机、集群、数据库右侧聊天仍可用「收起面板」关掉，标题栏 AI 按钮仍能再打开。
- 打开 Home 不发起 SSH。离开 Home 后，先前的主机/集群/数据库聊天快照还在。
- 设置里的 MCP「发到聊天安装」仍关闭设置并把说明发到 `local` 聊天。
- 未登记用户 MCP 时，Home 工具仍只有 `terminal_exec`、`web_search`、`web_fetch`、`ask_user`。

## 架构

| 文件 | 职责 |
|---|---|
| `src/components/aiEngineer/AiEngineerPanel.tsx` | Home 不渲染 `WorkspacePanelHeadActions`；头部按钮打开 MCP |
| `src/App.css` | `.is-home-workspace` 铺满并 `transform: none` |
| `src/stores/workspacePanelSwitch.ts` | `sessionId === local` 时不关闭 AI |
| `src/stores/downloadSettingsStore.ts` | `openAppSettings("mcp")` 记住要滚到目录 |
| `src/components/AppSettingsDialog.tsx` | 打开时把已有 MCP 段滚进视口 |
| `src/stores/workspacePanelSwitch.test.ts` | 本机不收起、主机仍可收起 |
| `src/lib/chromeContract.test.ts` | Home 面板不被滑出 |
| `e2e/app-shell.spec.ts` | Home 无收起按钮，MCP 目录可见 |

依赖方向：Home 按钮 → `openAppSettings` → 现有设置目录。收起按钮只存在于非 Home 面板。

## 设计

- Home 聊天铺满工作区。头部没有「收起面板」。点 Home 页签始终回到这块聊天。
- 空状态和头部都有「MCP 工具」。点击后打开现有设置对话框，并滚到 MCP 目录。安装按钮行为不变。
- 主机侧栏聊天的收起按钮和标题栏 AI 开关保持原样。
- 文案复用 `shell.json` 的 `settingsMcpTools`。

## 任务

### Task 1: Home 不能收起

**Files:**
- Modify: `src/stores/workspacePanelSwitch.ts`
- Modify: `src/stores/workspacePanelSwitch.test.ts`
- Modify: `src/App.css`
- Modify: `src/lib/chromeContract.test.ts`
- Modify: `src/components/aiEngineer/AiEngineerPanel.tsx`
- Modify: `e2e/app-shell.spec.ts`

- [x] **Step 1:** 失败测试：本机 `collapseWorkspacePanel` 不调用 close；主机仍调用；Home CSS 含 `transform: none`；Home 聊天里没有收起按钮。
- [x] **Step 2:** 看到失败后再改收起逻辑、CSS 和头部。
- [x] **Step 3:** 这一层测试通过。

### Task 2: Home 上打开 MCP 目录

**Files:**
- Modify: `src/stores/downloadSettingsStore.ts`
- Modify: `src/components/AppSettingsDialog.tsx`
- Modify: `src/components/aiEngineer/AiEngineerPanel.tsx`
- Modify: `e2e/app-shell.spec.ts`
- Modify: `docs/TEST_MATRIX.md`

- [x] **Step 1:** 失败测试：Home 的 MCP 按钮打开 `settings-mcp-catalog`。
- [x] **Step 2:** 看到失败后再把按钮接到现有设置目录。
- [x] **Step 3:** 这一层测试通过，并更新测试矩阵。
