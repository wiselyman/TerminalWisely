# 已确认 fill/click 不续跑 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用户再次发送已确认说法时，宿主立刻回放，不把上一轮 `home_browser_*` 续跑进模型。网页任务有 fill 或 click 即可执行，不必 wait。

**Architecture:** sidecar `_steps_runnable` 与前端 `stepsRunnable` 去掉网页 wait 硬要求。发送时唯一匹配则不带 `resume_run_id`。空 `objectValue` 不把输入框写成空串。

**Tech Stack:** `loader.py`、`operationProject.ts`、`operationTaskReplay.ts`、`aiEngineerStore.ts`

## Global Constraints

- 不点名站点、账号；不把密码写入 JSON。
- 零匹配仍可探索；shell 仍要 wait+read。

---

## 要保住的旧行为

- 未匹配请求仍可 `home_browser_*`。
- 含 wait 的任务仍可回放。
- `skipNextResume` 仍跳过续跑。
- 侧栏仍无任务列表。

## 架构

| 文件 | 职责 |
|---|---|
| `operationProject.ts` / `loader.py` | 网页 `(open\|\|fill\|\|click)` 即可执行 |
| `aiEngineerStore.ts` | 唯一匹配不传 `resume_run_id` |
| `operationTaskReplay.ts` | objectValue 为空则跳过 fill |
| 测试 | 对应断言 |

## 设计

同一句话再次发送：聊天里是 `operation_task_run`，状态栏不再「已从先前会话日志续跑」。对话框仍只列出已确认说法。

---

## 任务

### Task 1: fill/click 可回放，唯一匹配不续跑

- [x] 测试：无 wait 的 fill+click 可执行；唯一匹配 `shouldSkipSessionResume`；空 objectValue 的 fill 脚本不写 `value=""`。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。
