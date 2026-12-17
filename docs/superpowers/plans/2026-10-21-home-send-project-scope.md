# Home 发送写入当前项目聊天 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** 在「运维」里问 CPU，右侧聊天要出现这次对话，不能只在左栏出命令、右栏仍是空的新对话。

**Architecture:** `sendMessage` 的 `runScope` 必须与面板 `panelFiberChatScopeKey(sessionId, serverId, boundProjectId)` 相同。本机发送不能再用 `aiChatScopeKey("local")`。

**Tech Stack:** Vitest、现有 `projectChatScope` / `panelFiberChatScopeKey`。

## 要保住的旧行为

- 切项目仍隔离聊天；运维看不到 SCADA 的网页记录。
- 本机执行仍走 `LOCAL_CHAT_SESSION`（`ai_local_exec`）。
- 主机 SSH / K8s 的 runScope 不变。
- 左栏命令面仍从本次 `terminal_exec` 更新。

## 架构

| 落点 | 职责 |
|------|------|
| `runChatScopeForSend({ sessionId, serverId, clusterId, projectId })` | Home → `projectChatScope(projectId)`；K8s / SSH 与现在一致 |
| `sendMessage` | `runScope` 用它，并把 `chatScope` 设成同一值 |

## 设计

- 运维项目里发「CPU占用怎么样」：右栏出现用户句和工具过程，左栏仍是 `top` 输出。
- 标题从「新对话」变成这句问话（已有 bumpTitle）。
