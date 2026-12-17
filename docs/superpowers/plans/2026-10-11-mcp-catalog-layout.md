# MCP 配置页布局 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** MCP 对话框按「本机已配置 → 从目录安装 → 手动配置」排列，每块只讲自己的事。

**Architecture:** 只改 `McpCatalogDialog` 的区块顺序和文案。手动配置用现有 `connection-form` + `.modal-body .form-row`。空配置用 `empty-state`，不放进带边框的列表。

**Tech Stack:** 现有 Modal、connection-form、`--tw-*`。

## Global Constraints

- 安装仍只把说明发到 Home 聊天。
- 只显示当前系统能安装的目录项。
- 不新开颜色、字号或圆角。

---

## 要保住的旧行为

- Home 标题栏图标打开这个对话框，里面没有版本检查和下载目录。
- 目录里的「发到聊天安装」仍关闭对话框并把说明发到 `local` 聊天。
- 手动保存仍合并进 `user_mcp.json`，移除仍删掉对应服务器。
- 其他系统的条目仍不出现。

## 架构

| 文件 | 职责 |
|---|---|
| `src/components/McpCatalogDialog.tsx` | 三块顺序与表单壳 |
| `src/i18n/locales/zh-CN/shell.json`、`en/shell.json` | 三块标题和各自一句说明 |
| `src/App.css` | `connection-form` 的 textarea 与 input 同一套边框 |
| `src/lib/chromeContract.test.ts` | 源码顺序：已配置、目录、手动配置 |
| `e2e/app-shell.spec.ts` | 对话框里三块从上到下 |

依赖方向：对话框只重排现有数据，不改 catalog 过滤和保存函数。

## 设计

- 第一块「本机已配置」：一句说明 client 会按这些条目启动。没有条目时用 `empty-state`，不画列表框。有条目时才出现列表和「移除」。配置文件路径跟在这块下面。
- 第二块「从目录安装」：一句说明只列这台电脑能用的，安装发到 Home 聊天。下面是目录列表。
- 第三块「手动配置」：`connection-form`，标签在输入框上方（名称、命令、参数、环境变量）。保存按钮在 `.form-row` 右下角。
- 页顶不再放一段同时讲三件事的说明。

## 任务

### Task 1: 按三块重排 MCP 对话框

**Files:**
- Modify: `src/components/McpCatalogDialog.tsx`
- Modify: `src/i18n/locales/zh-CN/shell.json`
- Modify: `src/i18n/locales/en/shell.json`
- Modify: `src/App.css`
- Modify: `src/lib/chromeContract.test.ts`
- Modify: `e2e/app-shell.spec.ts`

- [x] **Step 1:** 失败测试：源码里已配置在目录之前，手动配置用 `connection-form`，空状态不在列表框里。
- [x] **Step 2:** 看到失败后再重排。
- [x] **Step 3:** 这一层测试通过。
