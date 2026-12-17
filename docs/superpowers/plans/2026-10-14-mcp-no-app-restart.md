# 安装 MCP 后不让用户重启本应用 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 代理在登记或更新用户 MCP 之后，告诉用户下一条消息即可使用，不再让用户重启本应用。

**Architecture:** 本机系统提示和目录安装/更新话术各加一句通用规则。下一轮对话本来就会重读 `user_mcp.json` 并启动新登记的服务器。不改启动逻辑，不点名某一台服务器。

**Tech Stack:** `prompts.py`、`mcpCatalog.ts`、pytest、vitest。

## Global Constraints

- 不在提示里点名某一台 MCP 服务器。
- 不要求用户退出或重启本应用。
- 已有「不要按重启按钮」仍保留，那是指不要让用户去重启服务器进程。

---

## 要保住的旧行为

- 写入 `user_mcp.json` 后，下一条用户消息重新读取配置并启动新登记的服务器。
- 同一轮里已经列给模型的工具表不变。
- 服务器进程退出后，下一次工具调用仍按当前配置再启动，不要求用户按重启按钮。
- 安装按钮仍只把话术送进聊天，不直接跑安装命令。

## 架构

| 文件 | 职责 |
|------|------|
| `agent-sidecar/app/agent/prompts.py` | 本机系统提示：配置写入后下一条消息加载，不要让用户重启本应用 |
| `src/lib/aiEngineer/mcpCatalog.ts` | 安装话术与更新话术带同一句，中英文都有 |
| `agent-sidecar/tests/test_tw_mcp_tools.py` | 断言本机提示 |
| `src/lib/aiEngineer/mcpCatalog.test.ts` | 断言安装与更新话术 |

依赖方向不变：目录话术是用户消息，系统提示是每轮本机对话的规则。

## 设计

- 模型对用户说：配置已经写入，下一条消息就能用这台服务器。
- 模型不说「重启应用」「重启 TerminalWisely」或任何等价说法。
- 安装、更新两条话术都写明。界面没有新控件。

### Task 1: 提示禁止让用户重启本应用

- [x] 失败测试：本机提示、安装话术（中/英）、更新话术（中/英）都包含「下一条消息加载」和「不要让用户重启本应用」。
- [x] 看到失败后再补这三处句子。
