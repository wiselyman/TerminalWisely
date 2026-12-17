# Windows Cursor 登录后探测不到 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Windows 上浏览器登录 Cursor 成功后，探测与「重新检测」能认出已登录；不再在「等待浏览器」后仍显示「登录」。

**Architecture:** `cursor-agent status` 的输出在 `local_cli._auth_status` 里按字节解码（复用登录管道的 UTF-16 逻辑）。前端 `runGuidedRuntimeLogin` 只有探针 `ready` 才结束，不把「登录进程退出」当成已登录。

**Tech Stack:** Python sidecar、Vitest。

## Global Constraints

- 空的 `status` 输出仍是 `login_needed`。
- macOS / Linux 探测路径仍可用。
- 不硬编码单个 Cursor 版本号。

---

## 要保住的旧行为

- 没装 CLI 仍是 `install_needed`。
- 假运行时（`TW_AI_CURSOR_FAKE`）仍直接就绪。
- 空 status / 明确未登录文案仍是 `login_needed`。
- 探测超时仍是 `probe_inconclusive`，已安装不降成未安装。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/runtime/local_cli.py` | 探针按字节解码 UTF-16；解析 `loggedIn` |
| `agent-sidecar/app/runtime/cli_login.py` | 复用同一解码函数；进程退出且未认证时不标 succeeded |
| `src/lib/aiEngineer/guidedRuntimeLogin.ts` | 仅在探针 ready 时结束等待 |
| 测试 | `test_local_cli_probe.py`、`guidedRuntimeLogin.test.ts` |

## 设计

- 用户在系统浏览器完成 Cursor 登录后，轮询或「重新检测」调用 `cursor-agent status`，能读到 `{"loggedIn":true}`（含 UTF-16）。
- 登录子进程先退出但 status 尚未就绪时，界面继续「等待浏览器」，直到探针 ready 或超时。
- 超时仍提示登录失败，按钮回到「登录」。

## 任务

### Task 1: 探针解码 + 前端不误报成功

**Files:**
- Modify: `agent-sidecar/app/runtime/local_cli.py`
- Modify: `agent-sidecar/app/runtime/cli_login.py`
- Modify: `src/lib/aiEngineer/guidedRuntimeLogin.ts`
- Modify: `agent-sidecar/tests/test_local_cli_probe.py`
- Modify: `src/lib/aiEngineer/guidedRuntimeLogin.test.ts`
- Modify: `docs/TEST_MATRIX.md`

- [x] **Step 1:** 失败测试：UTF-16 `loggedIn:true` 探针为 ready；登录 phase=succeeded 但探针仍 login_needed 时继续等待。
- [x] **Step 2:** 看到失败后再改解码与 guided login。
- [x] **Step 3:** 这一层通过，再跑全量。
