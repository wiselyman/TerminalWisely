# 走通即技能点 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 绑定工程后，走通一次页面操作就提出技能点（`operation_task_propose`）；用户确认后可回放、可 `compose`。不把密码写入步骤，不点「提炼为 Skill」。

**Architecture:** click 后仍跳过 wait/get_url/再观察，但先 nudge propose，提出成功后再 conclude。工程对话框列出已确认说法。网页任务有 click+wait 即可执行（read 可选）。

**Tech Stack:** `probe_streak.py`、`loop.py`、`verify.py`、`prompts.py`、`operationProject.ts`、`OperationProjectDialog.tsx`

## Global Constraints

- 不点名站点、账号；步骤只用可见文案，不含密钥。
- 侧栏仍是 EntityRow，不出现 `operation-project-task-list`。
- 对话框仍是 `Modal` + `connection-form`。

---

## 要保住的旧行为

- 未绑定工程：click 后一次 snapshot 仍直接收束。
- 已确认且唯一匹配：宿主仍直接回放，不逛页。
- 「提炼为 Skill」按钮语义不变。
- 侧栏项目行仍无任务列表。
- 密码不写入 project JSON。

## 架构

| 文件 | 职责 |
|---|---|
| `probe_streak.py` | 再观察可 skip；`operation_task_propose` 不 skip |
| `verify.py` | `TASK_PROPOSE_NUDGE` |
| `loop.py` | 已观察且未提出 → nudge propose；提出后 conclude |
| `prompts.py` | 走通后立刻 propose，步骤用可见标签、不写密钥 |
| `operationProject.ts` | click+wait 可执行，read 可选 |
| `OperationProjectDialog.tsx` | 只读列出已确认说法 |
| 测试 / i18n / `TEST_MATRIX.md` | 对应断言 |

## 设计

走通后聊天输入框上方仍是现有「确认这条任务 / 先不保存」。编辑项目对话框用 `modal-hint` 列出已确认说法。组合仍说「把 A 和 B 拼成：…」由模型 `compose`，再确认。

---

## 任务

### Task 1: 观察成功后先 propose 再收束

- [x] 测试：click 后 skip wait，不 skip `operation_task_propose`；已观察且未 propose 时不 FORCE none。
- [x] 实现 nudge；提出后 FORCE conclude。
- [x] pytest 通过。

### Task 2: 提示与可执行规则、对话框列出说法

- [x] 测试：提示含 propose、visible labels、no secrets；click+wait 无 read 仍 runnable；对话框含 skill phrases testid。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。
