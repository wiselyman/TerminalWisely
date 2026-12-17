# MCP 目录：Chrome WebMCP、WPS、可用的桌面操控 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 当前系统的目录里有专门的 Chrome WebMCP 和 WPS；macOS 上的 Open Computer Use 按官方方式登记，能当 MCP 服务器启动。

**Architecture:** 只改前端目录 `src/lib/aiEngineer/mcpCatalog.ts`。不往 `capabilities.yaml` 加软件白名单。安装仍把说明发到 Home 聊天。

**Tech Stack:** 现有目录、Vitest、Playwright。

## Global Constraints

- 只列当前系统能用的条目。
- 每条仍有 https 文档地址。
- 不在 Agent 提示里点名这些软件做分支。

---

## 要保住的旧行为

- Playwright 仍在浏览器类里。
- Windows 专用的 Windows-MCP、OfficeMCP 仍不出现在 macOS 目录。
- 安装按钮仍发到聊天，不在按钮里跑 npm。

## 架构

| 文件 | 职责 |
|---|---|
| `src/lib/aiEngineer/mcpCatalog.ts` | Chrome WebMCP、跨平台 WPS、修正 Open Computer Use 启动参数 |
| `src/lib/aiEngineer/mcpCatalog.test.ts` | darwin 目录包含这两条，且桌面操控带 `mcp` 参数 |
| `e2e/app-shell.spec.ts` | 目录页能看到 Chrome 与 WPS |

## 设计

- 浏览器类增加「Chrome WebMCP」：`npx chrome-devtools-mcp@latest --experimental-webmcp`，官网指向 Chrome WebMCP 文档。
- 办公类的 WPS 在 macOS、Windows、Linux 都列出，文档指向跨平台 WPS MCP。Windows COM 专用的 OfficeMCP 仍只在 Windows。
- Open Computer Use 的登记命令是 `open-computer-use`，参数 `mcp`。macOS 14+ 需要辅助功能和屏幕录制。

## 任务

### Task 1: 目录条目

**Files:**
- Modify: `src/lib/aiEngineer/mcpCatalog.test.ts`
- Modify: `src/lib/aiEngineer/mcpCatalog.ts`
- Modify: `e2e/app-shell.spec.ts`
- Modify: `docs/TEST_MATRIX.md`

- [x] **Step 1:** 失败测试：darwin 目录含 `chrome-webmcp` 与 `wps-office`；Open Computer Use 的参数含 `mcp`。
- [x] **Step 2:** 看到失败后再改目录。
- [x] **Step 3:** 这一层通过，再跑全量。
