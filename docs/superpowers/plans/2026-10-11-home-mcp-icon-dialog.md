# Home MCP 图标与独立目录 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home 聊天正文不再放 MCP 按钮。标题栏用现有 28px 图标打开只含 MCP 目录的对话框。

**Architecture:** 目录从 `AppSettingsDialog` 拆到 `McpCatalogDialog`。Home 头部图标只切换这个对话框。设置对话框仍只有版本和下载目录。

**Tech Stack:** 现有 `Modal`、`ai-engineer-icon-btn`、`app-settings-mcp-*`。

## Global Constraints

- 安装仍只把说明发到 Home 聊天。
- 不新开颜色或字号。图标沿用 `ai-engineer-icon-btn`（28px）。
- 对话框用现有 `Modal`。

---

## 要保住的旧行为

- Home 聊天仍铺满工作区，没有「收起面板」。
- 设置对话框仍能看版本、检查更新、改下载目录。
- 目录里的「发到聊天安装」仍关闭对话框并把说明发到 `local` 聊天。
- 主机侧栏聊天的收起按钮还在。

## 架构

| 文件 | 职责 |
|---|---|
| `src/components/McpCatalogDialog.tsx` | 只渲染 MCP 目录、已登记、自定义 |
| `src/components/AppSettingsDialog.tsx` | 去掉 MCP 段 |
| `src/components/aiEngineer/AiEngineerPanel.tsx` | Home 头部图标；正文空状态不放按钮 |
| `src/stores/downloadSettingsStore.ts` | 去掉 `settingsFocus` |
| `e2e/app-shell.spec.ts` | 图标打开目录，对话框里没有版本检查和下载目录 |

依赖方向：图标 → `McpCatalogDialog` → 现有安装说明发送。设置对话框不再引用目录。

## 设计

- 空状态只留一句说明，没有 MCP 按钮。
- 标题栏图标和搜索、大纲同一排：`ai-engineer-icon-btn`，16px 线标，`aria-label` 为「MCP 工具」，按钮上不写字。
- 点图标打开标题为「MCP 工具」的 `Modal`。里面是目录、已登记和自定义。没有「关于」和「下载目录」。
- 设置菜单仍打开原来的版本和下载对话框。

## 任务

### Task 1: 独立 MCP 对话框和图标入口

**Files:**
- Create: `src/components/McpCatalogDialog.tsx`
- Modify: `src/components/AppSettingsDialog.tsx`
- Modify: `src/components/aiEngineer/AiEngineerPanel.tsx`
- Modify: `src/stores/downloadSettingsStore.ts`
- Modify: `src/lib/chromeContract.test.ts`
- Modify: `e2e/app-shell.spec.ts`
- Modify: `e2e/settings-i18n.spec.ts`
- Modify: `docs/TEST_MATRIX.md`

- [x] **Step 1:** 失败测试：Home 入口是图标按钮；空状态没有 MCP 按钮；设置源码不含目录；目录在独立对话框。
- [x] **Step 2:** 看到失败后再拆对话框并换图标。
- [x] **Step 3:** 这一层测试通过。
