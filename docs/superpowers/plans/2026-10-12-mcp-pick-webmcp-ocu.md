# 选定 WebMCP 与 Open Computer Use Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 目录里的 WebMCP 走 Chrome 官方桥，桌面操控改用 star 和 npm 都指向的 iFurySt Open Computer Use。

**Architecture:** 只改 `mcpCatalog.ts` 的两条登记。安装仍发到 Home 聊天。

**Tech Stack:** 现有目录与 Vitest。

## Global Constraints

- 不往 capabilities.yaml 加软件名。
- 每条仍有 https 文档地址。
- 当前系统过滤不变。

---

## 要保住的旧行为

- Playwright、WPS、Chrome 桥接条目仍出现在 macOS 目录。
- Windows-MCP 仍不出现在 macOS。
- 安装按钮仍不直接跑 npm。

## 架构

| 文件 | 职责 |
|---|---|
| `src/lib/aiEngineer/mcpCatalog.ts` | 两条选定后的登记 |
| `src/lib/aiEngineer/mcpCatalog.test.ts` | 锁住包名和文档地址 |

## 设计

- WebMCP 是网页标准。目录行保留 Chrome 官方 `chrome-devtools-mcp --experimental-webmcp`，文档仍是 `developer.chrome.com` 的 WebMCP 页。名称写明这是经 Chrome 接入标准。
- Open Computer Use 改为 `npm i -g open-computer-use`（iFurySt），文档 `https://github.com/iFurySt/open-codex-computer-use`，启动仍是 `open-computer-use mcp`。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：桌面文档地址含 iFurySt，安装步骤是无作用域的 `open-computer-use`；Chrome 参数含 `chrome-devtools-mcp` 与 `--experimental-webmcp`。
- [x] **Step 2:** 看到失败后再改目录。
- [x] **Step 3:** 这一层通过，再跑全量。
