# 跨对话复用用户 MCP 进程 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 同一台用户 MCP 服务器在后续对话里继续用已经活着的进程，已打开的文档不用重新打开。

**Architecture:** 按服务器名在 sidecar 进程里留一份客户端。启动命令、参数、环境变量没变且进程还活着就交回同一个客户端。变了或进程已退出才关掉再启动。本机提示要求沿用该进程已经打开的内容，不要杀掉它拉起的程序，也不要再次打开已经开着的文档。

**Tech Stack:** `user_mcp.py`、`loop.py`、`prompts.py`、pytest。

## Global Constraints

- 不点名某一款软件或某一种网页工具。
- 工具参数仍然不是本地 shell 命令。
- 进程已退出时仍只再启动一次。JSON-RPC 参数错误不重启。

---

## 要保住的旧行为

- 同一次对话里，进程还活着时继续用原来的客户端。
- 进程退出后，下一次工具调用按当前配置再启动并重试这一次。
- 握手被拒绝的服务器仍不进入工具列表，也不留在复用表里。
- 工具结果仍是不可信数据。工具参数不会变成第二条进程命令。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/runtime/user_mcp.py` | 按服务器名复用活着的客户端；配置变化或进程退出才换新的 |
| `agent-sidecar/app/agent/loop.py` | 新的一轮向这张表要客户端，不再每轮 `Popen` |
| `agent-sidecar/app/agent/prompts.py` | 沿用已打开的内容，不要杀该进程拉起的程序 |

`loop.py` 只改获取客户端的那一处。不把复用表放进 `AgentLoop`，否则每轮新建 loop 仍会再启动一套。

## 设计

- 用户连续发消息时，上一轮已经拉起的服务器进程保持运行，它打开的文档还在。
- 启动参数改了之后，旧进程关掉，按新参数启动。下一句对话再用新进程。
- 代理看到文档已经开着，就直接调用工具。它不再为了清锁去杀进程，也不再打开同一个文档。

## 任务

### Task 1

- [x] 失败测试：两个 `AgentLoop` 用同一条服务器配置取客户端，只启动一个进程，两次拿到同一个客户端。配置参数变了则旧进程退出并启动新的。
- [x] 看到失败后再实现复用表，并让 `loop._user_mcp_clients` 使用它。退出后的重试也把新客户端放回这张表。
- [x] `pytest agent-sidecar/tests/test_user_mcp.py` 通过。

### Task 2

- [x] 失败测试：本机系统提示包含跨对话保持该进程，以及不要再次打开已经开着的文档。
- [x] 看到失败后补上这一句。
- [x] 更新 `docs/TEST_MATRIX.md` 对应行。
- [x] `./scripts/run-all-tests.sh` 通过。
