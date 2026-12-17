# Home browser 页变后停止再观察 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 点击或按键改变页面后，只允许一次成功 snapshot；其余 wait / get_url / tab_list / 再 snapshot / navigate 由 harness 跳过并收束。不写登录或凭据特判。

**Architecture:** 通用守卫放在 `probe_streak.py`：本轮已有 click/press_key/select 之后，再观察类工具一律跳过（第一次 snapshot 除外）。loop 在执行队列里跳过并 `FORCE_TOOL_CHOICE_NONE`。提示词只写「snapshot 优先于 wait/get_url」。

**Tech Stack:** `probe_streak.py`、`loop.py`、`prompts.py`、`schema.py`、pytest

## Global Constraints

- 不点名站点、账号、登录、凭据表、仪表盘。
- 不为单个页面写正则。
- click 后仍允许同轮继续 fill/click；只跳过再观察。

---

## 要保住的旧行为

- navigate 后第一次 snapshot 仍执行（还没有 click，要拿 refs）。
- fill 后不因此跳过后续 click。
- 连续 `terminal_exec` 满 4 次仍强制收束。
- 提示不含 sign-in / credentials form。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/harness/guards/probe_streak.py` | `home_browser_should_skip_reobserve` / `home_browser_page_already_observed` |
| `agent-sidecar/app/agent/loop.py` | 跳过队列里的再观察工具，然后强制 conclude |
| `agent-sidecar/app/agent/prompts.py` | snapshot 优先；页变后一次 snapshot，已能回答就停 |
| `agent-sidecar/app/tools/schema.py` | wait / tab_list / tab_new 不再要求 snapshot again |
| `agent-sidecar/tests/test_probe_streak.py` | 守卫单测 |
| `docs/TEST_MATRIX.md` | probe streak 行补「click 后一次 snapshot 即停再观察」 |

## 设计

用户路径：打开页 → snapshot → fill → click → 一次 snapshot → 聊天回答。成功时不再出现 wait/get_url/tab_list/再 navigate。失败（snapshot cancelled）不跳过（未观察成功）。复用 CONCLUDE_NUDGE，无新 UI。

---

## 任务

### Task 1: 守卫 — click 后只留一次 snapshot

- [ ] **Step 1: 写会失败的测试**

`test_probe_streak.py`：click 之后 wait/get_url/tab_list/navigate 应 skip；第一次 snapshot 不 skip；成功 snapshot 后再 snapshot 应 skip。仅 navigate+snapshot（无 click）不 skip。fill+snapshot 不 skip 后续 click。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd agent-sidecar && . .venv/bin/activate && PYTHONPATH=. python -m pytest tests/test_probe_streak.py -q`
Expected: FAIL（新函数不存在）

- [ ] **Step 3: 最小实现**

实现守卫；loop 在 `_handle_tool_call` 前对再观察工具 skip；本轮已观察成功则 `FORCE_TOOL_CHOICE_NONE` + CONCLUDE_NUDGE。

- [ ] **Step 4: 跑测试确认通过**

Run: `cd agent-sidecar && . .venv/bin/activate && PYTHONPATH=. python -m pytest tests/test_probe_streak.py tests/test_tw_mcp_tools.py -q`
Expected: PASS

### Task 2: 提示与 wait 说明去掉连环观察

- [ ] **Step 1: 写会失败的测试**

本机提示含 prefer snapshot over wait 或 do not wait / get_url / tab_list / navigate to re-observe。wait 的 description 不含 After navigate or a full page change, snapshot again。仍不含 sign-in。

- [ ] **Step 2–4:** 改 prompts/schema，跑 pytest，更新矩阵。
