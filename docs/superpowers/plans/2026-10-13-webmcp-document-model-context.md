# WebMCP 页面接口 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 安装说明写明页面工具挂在 `document.modelContext`，避免把 `navigator.modelContext` 当成未启用。

**Architecture:** 只改目录安装步骤。Chrome 155 在 `--enable-features=WebMCP` 下，普通网页上 `document.modelContext` 是对象。

**Tech Stack:** `mcpCatalog.ts`

## Global Constraints

- 不在 Agent 提示里点名这一条。

---

## 要保住的旧行为

- 启动参数仍是 `--categoryExperimentalWebmcp` 和 `--chrome-arg=--enable-features=WebMCP`。
- 仍要求 Chrome 150 或更新。

## 架构

| 文件 | 职责 |
|---|---|
| `src/lib/aiEngineer/mcpCatalog.ts` | 安装步骤写明页面接口 |
| `src/lib/aiEngineer/mcpCatalog.test.ts` | 断言 |

## 设计

- 安装步骤写明：页面用 `document.modelContext` 注册工具。`navigator.modelContext` 不是这个接口。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：安装步骤包含 `document.modelContext`。
- [x] **Step 2:** 看到失败后再改步骤。
- [x] **Step 3:** 这一层通过，再跑全量。
