# 确认条离开打字框 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 确认已走通任务的条出现在聊天记录和输入框之间，不再占用打字框内部。

**Architecture:** `pendingTaskProposal` 从 `.ai-engineer-composer` 挪到 `.ai-engineer-chat` 里、消息列表和 `composer-stack` 之间。仍用图标按钮，不用 `.form-row`。

**Tech Stack:** `AiEngineerPanel.tsx`、`App.css`、`chromeContract.test.ts`、现有 `--tw-*`。

## Global Constraints

- 不新开颜色字号。确认/放弃仍是图标。标题栏仍不写项目名。

---

## 要保住的旧行为

- 勾确认仍写入当前项目；× 仍关掉确认条。
- 输入框底部仍是模型选择和发送。
- 页签名称仍表示当前项目。

## 架构

| 文件 | 职责 |
|---|---|
| `AiEngineerPanel.tsx` | 确认条放在 messages 和 composer-stack 之间 |
| `App.css` | 确认条用已有 token，横排 |
| `chromeContract.test.ts` | 断言确认条在 composer 之前，且不在 composer-foot 里 |

## 设计

走通后，聊天记录下方、打字框卡片上方出现一行：左侧说法，右侧 × 和勾。打字框里只剩附件、输入和发送。

---

## 任务

### Task 1: 确认条移到输入框上方

- [x] 测试：`operation-task-proposal` 出现在 `ai-engineer-composer` 之前；不再包在 `composer-foot` 里。
- [x] 实现。
- [x] 更新 TEST_MATRIX。
- [x] `./scripts/run-all-tests.sh` 通过。
