# 项目聊天隔离 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** 切到「运维」只看见该项目的聊天，不再显示「机器人SCADA」的网页任务记录。

**Architecture:** Home 面板的 `panelScope` 用 `projectChatScope(boundProjectId)`，与 `bindLocalContext` 写入的 `chatScope` 对齐。`bindContext("local")` 不得把已绑定项目打回共享 `local`。

**Tech Stack:** Vitest、现有 `projectChatScope`。

## 要保住的旧行为

- 未绑定项目：Home 聊天仍是 `local` 范围。
- 主机 SSH / K8s 聊天 scope 不变（`session:` / `server:` / `cluster:`）。
- 本机执行仍走 `LOCAL_CHAT_SESSION`（`ai_local_exec`）。
- 绑定网页/本机运维仍切左栏工作面。

## 架构

| 落点 | 职责 |
|------|------|
| `panelFiberChatScopeKey(sessionId, serverId, projectId?)` | Home（`sessionId===local`）返回 `projectChatScope(projectId)` |
| `AiEngineerPanel` | 传入 `boundOperationProjectId` |
| `bindLocalContext()` 无参 | 读当前 `boundProjectId`，不要无条件回到 `local` |

## 设计

- 点侧栏「运维」：右栏空聊天或该项目自己的记录；SCADA 的 `get_app_state` 不在。
- 再点回「机器人SCADA」：网页任务记录回来。
- 未绑定：仍是原来的本机聊天。
