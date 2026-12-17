# 专用 MCP 工具优先于屏幕点击 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用户要做的事已有专用工具时，本机对话调用该工具；屏幕点击只补没有专用工具的界面步骤。

**Architecture:** 本机系统提示写清优先级。每个用户 MCP 工具的说明带上它所属的服务器名，模型能分清两台服务器。

**Tech Stack:** `prompts.py`、`user_mcp.py`、`loop.py`

## Global Constraints

- 不在提示或能力表里点名某一款软件。
- 屏幕工具仍然负责系统设置这类没有专用工具的点击。

---

## 要保住的旧行为

- 本机基础工具仍是 terminal_exec、web_search、web_fetch、ask_user。
- 用户 MCP 工具名不变，调用仍按原名找到对应服务器。
- 没有专用工具时，屏幕工具仍可完成系统设置。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/agent/prompts.py` | 专用工具优先，屏幕工具兜底 |
| `agent-sidecar/app/runtime/user_mcp.py` | 工具说明前加上服务器名 |
| `agent-sidecar/app/agent/loop.py` | 组装工具列表时使用该说明 |
| `agent-sidecar/tests/test_tw_mcp_tools.py` | 提示优先级 |
| `agent-sidecar/tests/test_user_mcp.py` | 说明带服务器名 |

## 设计

- 工具说明已经覆盖用户要做的事时，调用该工具。
- 能看屏幕、能点击的工具只用于没有其他工具覆盖的界面步骤，包括系统设置。
- 说明形如 `[服务器名] 原说明`。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：提示要求专用工具优先；工具说明带服务器名。
- [x] **Step 2:** 看到失败后再改提示和说明。
- [x] **Step 3:** 这一层通过，再跑全量。
