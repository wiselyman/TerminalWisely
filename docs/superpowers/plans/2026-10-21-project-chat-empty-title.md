# 空项目聊天标题 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** 运维聊天正文为空时，标题是「新对话」，不再留着「打开：http://10.6.20.241:…」。

**Architecture:** 标题跟可见消息走。Home 用 `panelScope` 的线程；可见消息为 0 则显示空标题。绑定后若线程正文已被清掉或不属于该类型，把 `title` 重置为 `New chat`。

**Tech Stack:** Vitest、Playwright。

## 要保住的旧行为

- 有正文的网页项目标题仍是那句用户话。
- 运维有自己的命令对话时，标题用自己的线程名。
- 切项目仍隔离正文。

## 架构

| 落点 | 职责 |
|------|------|
| `projectChatHeaderTitle` | 可见消息为 0 → 空标题，否则用线程 title |
| `AiEngineerPanel` Home | 标题用 panelScope；空列表不显示上一项目标题 |
| `bindLocalContext` | 加载后空/不符类型的线程 title 重置为 `New chat` |

## 设计

- 选中运维且右栏空：标题「新对话」，没有 `打开：http://…`。
- 选中机器人SCADA：标题仍是原来的网页对话名。
