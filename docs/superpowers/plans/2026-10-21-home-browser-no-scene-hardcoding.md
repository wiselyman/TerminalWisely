# Home browser 去掉登录场景特判 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 去掉提示词和 `tab_new` 说明里对「登录 / 凭据表 / 核验会话」的场景特判，收成通用观察规则。

**Architecture:** 只改 `prompts.py`、`schema.py` 和对应测试。probe-streak 把观察类 `home_browser_*` 当探查工具、native 停在工作面槽，都是通用机制，不动。

**Tech Stack:** `prompts.py`、`schema.py`、`test_tw_mcp_tools.py`

## Global Constraints

- 不点名站点、账号、软件。
- 不为登录、凭据表、会话核验写特判。
- 允许通用原则：用户消息里已有的文字可 fill；页面已变就不要再开标签观察；cancelled/空结果用上一次成功快照。

---

## 要保住的旧行为

- 本机提示仍要求 `home_browser_snapshot first`、observe-then-act、用户没给的密码/验证码在左栏输入。
- `home_browser_tab_new` 工具名和参数不变。
- 观察类 `home_browser_*` 仍计入 probe streak；fill/click 仍打断 streak。
- Tauri 网页面 native 仍停在工作面槽。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/agent/prompts.py` | 通用：已给文字可 fill；页变后一次 snapshot；已能回答就停；失败不另开标签 |
| `agent-sidecar/app/tools/schema.py` | `tab_new` 只在用户要再开一页时用，不用来再观察刚变过的页 |
| `agent-sidecar/tests/test_tw_mcp_tools.py` | 断言通用句，禁止 sign-in / credentials form |
| `docs/TEST_MATRIX.md` | 去掉「登录提交」措辞 |

## 设计

用户路径不变：在左栏网页里操作，聊天收束。界面无新控件。成功时提示词不再出现 sign-in / credentials form / verify session。失败（eval cancelled）仍根据上一次成功快照回答。

复用现有 Home 工作面与 probe-streak，不另做登录壳。

---

## 任务

### Task 1: 提示与 tab_new 改为通用句

**Files:**
- Modify: `agent-sidecar/tests/test_tw_mcp_tools.py`
- Modify: `agent-sidecar/app/agent/prompts.py`
- Modify: `agent-sidecar/app/tools/schema.py`
- Modify: `docs/TEST_MATRIX.md`

- [ ] **Step 1: 写会失败的测试**

`test_local_prompt_targets_this_computer`：含 fill 用户已写的文字、页变后 snapshot 一次、已能回答最新目标就停、不要另开标签再观察；**不含** `sign-in` / `sign in` / `credentials form`。`tab_new` 说明：用户要再开一页才用，不要再观察刚变过的页；不含 `sign-in`。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd agent-sidecar && . .venv/bin/activate && PYTHONPATH=. python -m pytest tests/test_tw_mcp_tools.py::test_local_prompt_targets_this_computer tests/test_tw_mcp_tools.py::test_home_browser_tab_new_is_not_for_session_verify -q`
Expected: FAIL（当前文案仍写 sign-in / session）

- [ ] **Step 3: 最小实现**

改提示和 `tab_new` description 为上面的通用句。矩阵行去掉「登录提交 / 核验会话」。

- [ ] **Step 4: 跑测试确认通过**

Run: `cd agent-sidecar && . .venv/bin/activate && PYTHONPATH=. python -m pytest tests/test_tw_mcp_tools.py -q`
Expected: PASS
