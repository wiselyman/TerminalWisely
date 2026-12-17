# 按系统加入微信 MCP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** macOS 目录有 BiboyQG/WeChat-MCP，Windows 目录有 barantt/wxauto-mcp，另一系统看不到对方那条。

**Architecture:** 只在 `mcpCatalog.ts` 加两条协作类条目。安装仍发到 Home 聊天。

**Tech Stack:** 现有目录、Vitest、Playwright。

## Global Constraints

- 不往 capabilities.yaml 加微信白名单。
- 每条有 https 文档地址。
- 只列当前系统能用的。

---

## 要保住的旧行为

- 企业微信、飞书、钉钉仍在。
- Windows-MCP 仍不出现在 macOS。
- 安装按钮仍不直接跑命令。

## 架构

| 文件 | 职责 |
|---|---|
| `src/lib/aiEngineer/mcpCatalog.ts` | 两条微信登记 |
| `src/lib/aiEngineer/mcpCatalog.test.ts` | 平台过滤 |
| `e2e/app-shell.spec.ts` | macOS 目录能看到 Mac 微信 |

## 设计

- macOS：`pip install wechat-mcp-server`，命令 `wechat-mcp`，文档 `https://github.com/BiboyQG/WeChat-MCP`。
- Windows：克隆 `wxauto-mcp`，用 `uv run wxauto_mcp.py`，文档 `https://github.com/barantt/wxauto-mcp`。
- Linux 两条都不显示。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：darwin 有 `wechat-mac` 且没有 `wxauto`；win32 相反。
- [x] **Step 2:** 看到失败后再加目录。
- [x] **Step 3:** 这一层通过，再跑全量。
