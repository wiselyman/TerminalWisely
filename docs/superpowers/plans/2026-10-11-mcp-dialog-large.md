# MCP 对话框加大 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** MCP 配置用共用的大对话框，约占窗口 92%，目录列表跟着变高。

**Architecture:** `Modal` 增加 `large`，样式是 `.modal.modal-large`。不给 MCP 单独写宽度。设置和数据库表单仍用原来的 `modal-wide`（560px）。

**Tech Stack:** 现有 Modal、`--tw-*`。

## Global Constraints

- 不为这一个对话框新写选择器宽度。
- 不把文本区写成 `60vh`。
- 页签、安装、手动配置行为不变。

---

## 要保住的旧行为

- 设置、新建数据库连接、集群粘贴仍是原来的 `modal-wide`。
- MCP 三个页签、当前系统目录、发到聊天安装、手动保存不变。
- 普通对话框仍是 420px。

## 架构

| 文件 | 职责 |
|---|---|
| `src/components/Modal.tsx` | `large` 加上 `modal-large` |
| `src/App.css` | `.modal.modal-large` 的宽高；大对话框里的目录列表取消 220px 上限 |
| `src/components/McpCatalogDialog.tsx` | 使用 `large` |
| `src/lib/modalChrome.test.ts` | 大对话框尺寸断言 |

## 设计

- 打开 MCP 后对话框宽 `min(92vw, 1080px)`，高 `min(92vh, 900px)`。
- 目录列表在这块里面拉高，不再停在 220px。
- 页签留在上方，下面是当前页的内容。

## 任务

### Task 1: 共用大对话框

**Files:**
- Modify: `src/lib/modalChrome.test.ts`
- Modify: `src/components/Modal.tsx`
- Modify: `src/App.css`
- Modify: `src/components/McpCatalogDialog.tsx`

- [x] **Step 1:** 失败测试：存在 `.modal.modal-large`，宽为 `min(92vw, 1080px)`。
- [x] **Step 2:** 看到失败后再加尺寸，并让 MCP 使用它。
- [x] **Step 3:** 这一层测试通过。
