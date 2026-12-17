# MCP 配置分页签 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** MCP 对话框用现有次级页签把「本机已配置」「从目录安装」「手动配置」分成三页，一次只显示一页。

**Architecture:** `McpCatalogDialog` 内一个 `useState` 页签。页签壳复用 `k8s-detail-tabs`（28px、`--tw-font-dense`）。不新开页签样式。

**Tech Stack:** 现有 Modal、`k8s-detail-tabs`、connection-form。

## Global Constraints

- 安装仍只把说明发到 Home 聊天。
- 目录仍只含当前系统能安装的条目。
- 不新开颜色、字号或圆角。

---

## 要保住的旧行为

- 打开对话框默认看到本机已配置；没有条目时仍是 `empty-state`。
- 切到「从目录安装」后，「发到聊天安装」仍关闭对话框并把说明发到 `local` 聊天。
- 切到「手动配置」后，保存仍合并进 `user_mcp.json`。
- 设置对话框仍只有版本和下载目录。

## 架构

| 文件 | 职责 |
|---|---|
| `src/components/McpCatalogDialog.tsx` | 三页签与只渲染当前页 |
| `e2e/app-shell.spec.ts` | 默认页是已配置；点页签才出现目录和手动表单 |
| `e2e/settings-i18n.spec.ts` | 安装前先切到目录页 |
| `src/lib/chromeContract.test.ts` | 对话框使用 `k8s-detail-tabs` |

依赖方向：页签只切换同一对话框里的三块现有内容。

## 设计

- 对话框标题仍是「MCP 工具」。标题下是一排页签：本机已配置、从目录安装、手动配置。
- 默认页是本机已配置，含说明、配置文件路径、空状态或已配置列表。
- 另外两页在未选中时不出现在页面上。
- 页签复用 `k8s-detail-tabs`：28px、上圆角、选中用 `--tw-fg` 和 `--tw-surface-2`。

## 任务

### Task 1: 三页签

**Files:**
- Modify: `src/components/McpCatalogDialog.tsx`
- Modify: `src/lib/chromeContract.test.ts`
- Modify: `e2e/app-shell.spec.ts`
- Modify: `e2e/settings-i18n.spec.ts`

- [x] **Step 1:** 失败测试：对话框源码含 `k8s-detail-tabs` 和 `role="tablist"`。
- [x] **Step 2:** 看到失败后再把三块放进页签。
- [x] **Step 3:** 这一层测试通过。
