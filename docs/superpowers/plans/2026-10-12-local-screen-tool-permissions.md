# 本机屏幕工具完成系统设置 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 本机对话在已有可点击屏幕的工具时，自己完成系统设置里的点击，而不是把步骤交还给用户。

**Architecture:** 只改本机系统提示。不点名任何一款 MCP，也不改权限数据库。

**Tech Stack:** `agent-sidecar/app/agent/prompts.py`

## Global Constraints

- 不把某个软件写进 capabilities.yaml，也不在提示里点名某一台 MCP。
- 密钥、密码、Touch ID 仍用 ask_user。

---

## 要保住的旧行为

- 本机工具列表仍是 terminal_exec、web_search、web_fetch、ask_user，再加用户 MCP 列出的工具。
- 没有屏幕工具时，ask_user 仍然可用。
- 权限面板名称仍来自系统本地化表。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/agent/prompts.py` | 本机提示：有屏幕工具就自己点系统设置 |
| `agent-sidecar/tests/test_tw_mcp_tools.py` | 提示包含这条规则 |

## 设计

- 本机提示写明：本轮工具列表里若有能看到或点击这台电脑屏幕的工具，系统设置和其他界面步骤调用该工具完成。
- ask_user 只用于密钥、密码、Touch ID，以及列表里没有屏幕工具的情况。
- 读到的权限名称仍按原样引用。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：本机提示要求用已列出的屏幕工具完成系统设置。
- [x] **Step 2:** 看到失败后改本机提示。
- [x] **Step 3:** 这一层通过，再跑全量。
