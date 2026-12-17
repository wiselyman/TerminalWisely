# 一次任务只用一台浏览器服务器 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 多台用户 MCP 都能打开或操作浏览器时，模型只选用其中一台并沿用它的工具。同名工具按服务器分开调用，不再静默打到配置里的第一台。

**Architecture:** 本机系统提示加一条通用规则。工具名只在多台服务器同时列出时改成 `服务器__工具名`，调用时还原成原名发给对应进程。不点名某一台服务器，不从目录里删掉任何一项。

**Tech Stack:** `prompts.py`、`user_mcp.py`、`loop.py`、pytest。

## Global Constraints

- 不在提示或代码里点名某一台 MCP 服务器。
- 不因为功能重叠就把某一项移出目录。
- 工具名唯一时仍用服务器自己的原名。

---

## 要保住的旧行为

- 只有一台服务器列出某个工具时，模型仍用这个工具的原名调用，请求发到那台服务器。
- 用户 MCP 进程仍按配置复用；进程退出后下一次调用再启动一次。
- 目录里的服务器都还在，安装按钮仍只把话术送进聊天。

## 架构

| 文件 | 职责 |
|------|------|
| `agent-sidecar/app/runtime/user_mcp.py` | 计算模型可见的工具名，并把调用名还原成服务器和原工具名 |
| `agent-sidecar/app/agent/loop.py` | 列工具和分发调用都走上面的函数 |
| `agent-sidecar/app/agent/prompts.py` | 多台都能操作浏览器时只选一台，同名工具用带服务器名的调用名 |
| `agent-sidecar/tests/test_user_mcp.py` | 同名工具打到被点名的那一台，裸名不打到第一台 |
| `agent-sidecar/tests/test_tw_mcp_tools.py` | 本机提示含这条规则 |

## 设计

- 模型看到两台都能打开或操作浏览器时，选定一台，这一轮剩下的步骤只用它的工具。不调用另一台会打开浏览器的工具。
- 同一个工具名出现在多台服务器上时，模型看到的名字是 `服务器__工具名`。裸名调用得到错误，不执行。
- 没有新界面。

### Task 1: 同名工具按服务器分发，并禁止再开第二台浏览器

- [x] 失败测试：两台都有同名工具时，带服务器名的调用打到对应进程；裸名不执行。本机提示要求只选一台浏览器服务器。
- [x] 看到失败后再改分发和提示。
