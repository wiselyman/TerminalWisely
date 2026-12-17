# 按项目类型回收聊天 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** 「运维」不再显示「机器人SCADA」的网页对话；那份记录只留在网页项目。

**Architecture:** 隔离前的 `local` 记录不能塞进任意空项目。用工具行判断工作面（网页 / 命令 / 文件），只迁入类型匹配且为空的项目。已经误塞进运维的网页记录，迁回空的网页项目。

**Tech Stack:** Vitest、现有 `primaryWorkSurface`。

## 要保住的旧行为

- 网页项目仍能收回隔离前的网页对话。
- 切到运维看不到 `get_app_state`。
- 本机发送仍写入当前项目 scope。
- 本机执行仍走 `LOCAL_CHAT_SESSION`。

## 架构

| 落点 | 职责 |
|------|------|
| `transcriptWorkSurface(messages)` | 命令工具 → command；文件工具 → file；其余工具 → web；无工具 → null |
| `transcriptFitsProjectKind` | null 只匹配 web；有工作面则与 `primaryWorkSurface(kind)` 一致 |
| `rehomeMisplacedProjectTranscripts` | 类型不匹配的项目记录迁到空的匹配项目 |
| `adoptLocalTranscriptIntoProject(map, scope, kind)` | 只迁入类型匹配的空项目 |
| `bindLocalContext` / hydrate | 先 rehome 再 adopt，kind 来自项目表 |

## 设计

- 点「运维」：右栏空或运维自己的命令对话，没有 Digital Monitoring。
- 点「机器人SCADA」：网页任务记录在。
