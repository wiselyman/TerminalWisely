# MCP 目录只显示当前系统 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** MCP 对话框只列出当前操作系统能安装的服务器。

**Architecture:** `listMcpCatalogForPlatform` 丢掉不匹配的条目。对话框不再渲染「其他系统」行。完整目录数据仍留在 `MCP_CATALOG`。

**Tech Stack:** 现有 Vitest 与 `McpCatalogDialog`。

## Global Constraints

- 不按软件名改 agent 提示。
- 安装仍只把说明发到 Home 聊天。

---

## 要保住的旧行为

- macOS、Windows、Linux 各自仍能看到 Playwright 这类三端都支持的条目。
- Windows 仍能看到 Windows-MCP、OfficeMCP 这类仅 Windows 的条目。
- 「发到聊天安装」、已登记、自定义服务器不变。
- 设置对话框仍只有版本和下载目录。

## 架构

| 文件 | 职责 |
|---|---|
| `src/lib/aiEngineer/mcpCatalog.ts` | `listMcpCatalogForPlatform` 只返回 `platforms` 含当前系统的条目 |
| `src/lib/aiEngineer/mcpCatalog.test.ts` | 断言其他系统的 id 不出现 |
| `src/components/McpCatalogDialog.tsx` | 去掉「其他系统」后缀和禁用行 |

依赖方向：对话框只消费过滤后的列表。

## 设计

- 打开 MCP 对话框，列表里每一行都能点「发到聊天安装」。
- 没有灰色的「其他系统」行。
- 当前系统没有专用服务器时，仍显示三端通用的条目，不显示别的系统专用条目。

## 任务

### Task 1: 按当前系统过滤目录

**Files:**
- Modify: `src/lib/aiEngineer/mcpCatalog.test.ts`
- Modify: `src/lib/aiEngineer/mcpCatalog.ts`
- Modify: `src/components/McpCatalogDialog.tsx`

- [x] **Step 1:** 失败测试：darwin 列表不含 `windows-mcp`，且每一项都可安装。
- [x] **Step 2:** 看到失败后再过滤，并去掉「其他系统」行。
- [x] **Step 3:** 这一层测试通过。
