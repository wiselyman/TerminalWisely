# 续跑不复述旧诊断 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 更新 MCP 时，最终回复不得复述上一轮诊断；配置里已有帮助印出的参数时，重启服务器并重测。

**Architecture:** 当前轮提示禁止粘贴旧回复。最终回复若大段来自更早的助手消息、且不在本轮工具结果里，先打回一次。更新话术写明已有参数就重启。

**Tech Stack:** `attachments.py`、`verify.py`、`loop.py`、`mcpCatalog.ts`

## Global Constraints

- 不点名某一款 MCP。
- 只打回一次，避免死循环。

---

## 要保住的旧行为

- 普通新对话不强制加 `[CURRENT_TURN]`。
- 续跑仍会钉住当前用户请求，仍禁止无故重下大文件。
- 本轮工具结果里本来就有的句子，可以出现在回复里。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/session/attachments.py` | 续跑提示：旧回复不是证据 |
| `agent-sidecar/app/harness/verify.py` | 判断回复是否在粘贴更早的助手消息 |
| `agent-sidecar/app/agent/loop.py` | 粘贴时打回一次 |
| `src/lib/aiEngineer/mcpCatalog.ts` | 更新话术：已有参数就重启并重测 |

## 设计

- 用户看到的不再是上一轮的进程号和猜出来的参数名。
- 配置已经包含 `--help` 里的参数时，代理重启那台服务器并重新测试，不再问要不要改成另一个参数。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：粘贴旧诊断被认出；更新话术要求不复述并重启重测。
- [x] **Step 2:** 看到失败后再改提示和打回。
- [x] **Step 3:** 这一层通过，再跑全量。
