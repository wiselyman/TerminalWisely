# Home 面板按项目类型过滤聊天 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** 选中「运维」时右侧绝不渲染网页项目的对话，即使 live `messages` 里还留着 SCADA 记录。

**Architecture:** 绑定后若当前 live 消息不属于该项目类型，禁止 early-return，并落到空的项目线程。面板再按 `transcriptFitsProjectKind` 过滤一层。误放到当前 project scope 的正文改存 `local`，再按类型回收。

**Tech Stack:** Vitest、现有 `transcriptFitsProjectKind`。

## 要保住的旧行为

- 网页项目仍显示网页对话。
- 运维自己的命令对话仍显示。
- 本机发送仍写入当前项目。

## 架构

| 落点 | 职责 |
|------|------|
| `persistCurrentThread` | 正文与当前 project 类型不符时写入 `local`，不污染运维 |
| `bindLocalContext` | live 不符时不得 early-return |
| `AiEngineerPanel` Home | `transcriptFitsProjectKind` 为假则显示空列表 |

## 设计

- 运维选中：右栏空或运维自己的记录，没有 Digital Monitoring / get_app_state。
- 机器人SCADA 选中：网页记录仍在。
