# 已确认网页任务必须能回放 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 前端已确认的 click+wait / fill+wait 任务，sidecar 也视为可执行，唯一匹配时宿主直接回放，不再逐步 `home_browser_*`。闸门用真实用户话，不看 `[HARNESS]` 插入。

**Architecture:** `operationProject.ts` 的 `stepsRunnable` 已是 `(open||fill||click) && wait`。镜像到 `loader.py` `_steps_runnable`。`_latest_user_text` 跳过 harness 用户消息。不改存储位置，不写密码。

**Tech Stack:** `loader.py`、`loop.py`、pytest `test_operation_project.py`

## Global Constraints

- 不点名站点、账号；步骤不含密钥。
- 侧栏仍无 `operation-project-task-list`。
- 唯一匹配仍宿主回放；零匹配仍可探索。

---

## 要保住的旧行为

- 未匹配请求仍可调用 `home_browser_*`。
- 已确认且含 open/fill + wait + read 的任务仍可回放。
- shell 仍要 wait+read；show_file 仍单独可执行。
- 密码不写入 project JSON。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/projects/loader.py` | `_steps_runnable` 与前端一致 |
| `agent-sidecar/app/agent/loop.py` | `_latest_user_text` 跳过 `[HARNESS]` |
| `agent-sidecar/tests/test_operation_project.py` | click+wait 可匹配回放；harness 不挡闸门 |

## 设计

用户再次发送包含已确认说法的话：宿主 `operation_task_run`，聊天里不再出现逐步 snapshot/fill/click。编辑项目对话框仍只列出已确认说法。任务仍在 WebView `localStorage` 键 `tw.operationProjects.v1`。

---

## 任务

### Task 1: sidecar 可执行规则与闸门对齐前端

- [x] 测试：click+wait 无 read 为 runnable；唯一匹配自动 `operation_task_run`；最后一条 `[HARNESS]` 用户消息时仍按真实用户话拦截逐步浏览。
- [x] 实现 `_steps_runnable` 与 `_latest_user_text`。
- [x] `./scripts/run-all-tests.sh` 通过。
