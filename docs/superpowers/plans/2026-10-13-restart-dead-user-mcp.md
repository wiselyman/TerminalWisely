# 用户 MCP 进程退出后重新拉起 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用户 MCP 进程退出后，下一次工具调用用当前配置再启动它。代理不从终端杀掉它，也不让用户去按一个不存在的重启按钮。

**Architecture:** 调用失败且进程已退出时，关掉旧客户端，按同一台服务器的 command/args 再开一个，并重试这一次调用。本机提示写明这条规则。

**Tech Stack:** `user_mcp.py`、`loop.py`、`prompts.py`、更新话术。

## Global Constraints

- 不点名某一款 MCP。
- 只重试一次。JSON-RPC 参数错误不重启。

---

## 要保住的旧行为

- 进程还活着时，同一次对话继续用原来的客户端。
- 握手被拒绝的服务器仍不进入工具列表。
- 工具结果仍是不可信数据。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/runtime/user_mcp.py` | 判断连接断开，并再启动一次 |
| `agent-sidecar/app/agent/loop.py` | 缓存换成新客户端 |
| `agent-sidecar/app/agent/prompts.py` | 不要杀进程，再次调用即可 |
| `src/lib/aiEngineer/mcpCatalog.ts` | 更新话术同样不要杀进程 |

## 设计

- `list_pages` 这类调用遇到断管时，应用自己再拉起服务器，用户不用找重启按钮。
- 代理不再用终端把这台服务器杀掉，也不告诉用户去设置里点 restart。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：进程退出后同一次调用能再启动；本机提示禁止杀掉服务器。
- [x] **Step 2:** 看到失败后再改客户端、缓存和提示。
- [x] **Step 3:** 这一层通过，再跑全量。
