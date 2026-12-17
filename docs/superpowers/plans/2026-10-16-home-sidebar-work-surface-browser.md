# Home 收起侧栏 + 网页走工作面 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home 打开时自动收起主机侧栏；本机网页步骤优先 `home_browser_navigate` 落左栏，不默认走会弹窗的用户 MCP 浏览器。

**Architecture:** 侧栏折叠状态在 `App.tsx` 随 `homeOpen` 切换，并用纯函数可单测。提示与 `home_browser_navigate` 工具说明写明：打开/检索时用工作面 URL（检索词写进 URL），勿对同一浏览任务调用用户 MCP 的 navigate/fill/click。

**Tech Stack:** React、Vitest、Playwright、sidecar prompts/schema、pytest。

## Global Constraints

- 不点名 Playwright / chrome-webmcp / 某浏览器产品做黑白名单。
- 不嵌真 Chrome；主机侧栏在非 Home 时行为不变。
- UI 仍用现有 `--tw-*` / `sidebar-collapsed`。

---

## 要保住的旧行为

- Home 仍是 `LOCAL_CHAT_SESSION`，打开不发起 SSH；无收起聊天按钮。
- 离开 Home 后侧栏恢复进入 Home 前的展开/收起状态；用户在非 Home 下手动折叠仍有效。
- 主机 Browser（SOCKS）、终端页签、右侧执行卡片/批准/停止不变。
- 用户 MCP 仍可登记；无 `home_browser_navigate` 时仍可按既有规则用用户 MCP 浏览器工具。

## 架构

| 文件 | 职责 |
|------|------|
| `src/lib/aiEngineer/homeSidebarCollapse.ts` | `homeOpen` 切换时侧栏折叠状态纯函数 |
| `src/App.tsx` | 进入/离开 Home 时应用该函数 |
| `agent-sidecar/app/agent/prompts.py` | 本机提示：工作面优先于用户 MCP 浏览器 |
| `agent-sidecar/app/tools/schema.py` | `home_browser_navigate` 说明：检索把 query 写进 URL |
| 测试 | vitest 折叠；pytest 提示/说明；e2e Home 侧栏收起 |

## 设计

### 侧栏

- Home + 主机/K8s 视图：`app-shell` 带 `sidebar-collapsed`（与现有折叠控件同一套）。
- Home + 数据库视图：侧栏展开，保留 DB 连接树（旧行为）。
- 离开 Home：恢复进入前状态。

### 网页优先工作面

- 有 `home_browser_navigate` 时：打开站点或检索 → 调用它，URL 可含查询参数；页面出现在左栏「网页」。
- 同一浏览任务不要再调用户 MCP 里打开/操控浏览器的工具。
- 需要用户在页面上点选、输密码、过验证码时：说明在左栏完成；不另开系统浏览器窗。

### 成功 / 失败

- 成功：Home 无主机列表挤占；百度类任务左栏 URL 变化，聊天里出现 `home_browser_navigate`。
- 失败：工具报错；左栏可停在上一 URL。

## 任务

### Task 1: Home 自动收起侧栏

- [x] 失败测试：`homeSidebarCollapse` 进入 Home → collapsed；离开 → 恢复。
- [x] e2e：打开 Home 后 `app-shell` 有 `sidebar-collapsed`。
- [x] 实现纯函数并接到 `App.tsx`。

### Task 2: 提示与工具说明优先工作面

- [x] 失败测试：本机 prompt 含「工作面优先 / 检索写入 URL / 勿用用户 MCP 浏览器同一步」；`home_browser_navigate` description 含检索 URL。
- [x] 改 `prompts.py` + `schema.py`；不点名具体 MCP 产品。

### Task 3: 矩阵与全量

- [x] 更新 `docs/TEST_MATRIX.md` 对应行。
- [x] `./scripts/run-all-tests.sh` 通过。
