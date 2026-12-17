# 网页项目收回隔离前的本机聊天 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** 打开「机器人SCADA」仍能看到隔离前聊过的记录，而不是空的 New chat；「运维」继续看不到这份网页对话。

**Architecture:** 隔离前 Home 聊天写在 `local`。绑定项目后面板读 `project:id`，旧记录成了孤儿。用纯函数把有正文的 `local` 线程迁到**当前空的** `project:id`，并清空 `local`，只迁一次。

**Tech Stack:** Vitest、Playwright、现有 `projectChatScope`。

## 要保住的旧行为

- 切到「运维」仍看不到 SCADA 的 `get_app_state`。
- 未绑定项目：Home 仍用 `local`。
- 主机 SSH / K8s scope 不变。
- 本机执行仍走 `LOCAL_CHAT_SESSION`。

## 架构

| 落点 | 职责 |
|------|------|
| `adoptLocalTranscriptIntoProject(map, projectScope)` | `project:` 且无 user/assistant 时，把有正文的 `local` 线程搬过去并清空 `local`；否则原样返回同一引用 |
| `bindLocalContext` | persist 之后、load 之前调用；已在同一 project scope 也要迁 |
| `ensureChatHistoryHydrated` / `applyScopeAfterDiskLoad` | 磁盘合并后再迁一次，避免空 New chat 盖住孤儿 `local` |

## 设计

- 打开已聊过的网页项目：右侧是原来的对话，不是 New chat。
- 再点「运维」：仍是空的或运维自己的记录。
- 迁走后 `local` 不再带这份正文，避免下一个空项目再领走。
