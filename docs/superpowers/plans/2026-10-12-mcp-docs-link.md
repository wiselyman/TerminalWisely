# MCP 目录官网链接 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 目录里每一行都能点开该 MCP 的官网 / 文档地址。

**Architecture:** 数据里已有 `docsUrl`。目录行在摘要下增加链接按钮，用已有 `openExternalUrl` 在系统浏览器打开。不在 WebView 里导航。

**Tech Stack:** `McpCatalogDialog`、`openExternalUrl`、`--tw-*`。

## Global Constraints

- 不新开颜色 token；链接用现有 `--tw-accent`。
- 目录条目都必须有非空 `https` 的 `docsUrl`。
- 安装仍发到 Home 聊天。

---

## 要保住的旧行为

- 三个页签、密钥默认收起、安装按钮行为不变。
- 打开链接走系统浏览器，不替换应用内页面。

## 架构

| 文件 | 职责 |
|---|---|
| `src/components/McpCatalogDialog.tsx` | 每行展示官网链接并调用 `openExternalUrl` |
| `src/App.css` | 链接行样式 |
| `src/i18n/locales/*/shell.json` | 「官网」文案 |
| `src/lib/aiEngineer/mcpCatalog.test.ts`、`chromeContract.test.ts`、`e2e/app-shell.spec.ts` | 每条有 docsUrl；UI 有链接 |

## 设计

- 摘要下面一行：可点的「官网」，`data-testid=settings-mcp-docs-<id>`。
- 点击用 `openExternalUrl(entry.docsUrl)`。

## 任务

### Task 1: 官网链接

**Files:**
- Modify: `src/lib/aiEngineer/mcpCatalog.test.ts`
- Modify: `src/lib/chromeContract.test.ts`
- Modify: `e2e/app-shell.spec.ts`
- Modify: `src/components/McpCatalogDialog.tsx`
- Modify: `src/App.css`
- Modify: `src/i18n/locales/zh-CN/shell.json`
- Modify: `src/i18n/locales/en/shell.json`
- Modify: `docs/TEST_MATRIX.md`

- [x] **Step 1:** 失败测试：每条 catalog 有 https docsUrl；对话框有 docs 链接。
- [x] **Step 2:** 看到失败后再改 UI 与文案。
- [x] **Step 3:** 这一层通过，再跑全量。
