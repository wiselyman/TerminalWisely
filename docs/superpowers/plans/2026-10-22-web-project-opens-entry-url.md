# 网页工程打开用系统地址 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 绑定或重新打开网页工程时，工作面打开「系统地址」，不被聊天记录里的 `home_browser_navigate` 盖掉。未绑定的 Home 仍跟聊天导航。

**Architecture:** 纯函数决定打开哪个 URL。`HomeWorkspace` 绑定工程时用 entryUrl；有绑定网页工程时不同步历史 webUrl。本轮工具仍由 toolBridge 改地址栏。

**Tech Stack:** `operationProject.ts`、`HomeWorkspace.tsx`、vitest

## Global Constraints

- 不点名站点或路径特判。
- 地址栏有系统地址时仍只读。

---

## 要保住的旧行为

- 未绑定 Home：聊天里的 navigate 仍更新地址栏。
- 绑定网页工程后地址栏仍只读。
- 运维/文件工程不打开网页。

## 架构

| 文件 | 职责 |
|---|---|
| `operationProject.ts` | `homeWebUrlAfterOpen`：绑定 web 用 entryUrl |
| `HomeWorkspace.tsx` | 绑定写 entryUrl；绑定 web 时忽略 transcript webUrl |
| 测试 | 历史 navigate 不能盖过系统地址 |

## 设计

打开或切到网页工程：地址栏是新建时填的系统地址。本轮 agent 导航仍会改当前页。站点自己跳转（例如加上子路径）不在本次改。

---

## 任务

### Task 1: 绑定网页工程以系统地址为准

- [x] 测试：绑定 web + 历史 navigate → 仍是 entryUrl；未绑定 → 用历史 URL。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。
