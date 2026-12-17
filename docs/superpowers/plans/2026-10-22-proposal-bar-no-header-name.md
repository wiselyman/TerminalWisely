# 确认条与聊天标题 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 确认技能点用输入框里已有的图标按钮，横排不折字。聊天标题栏不再重复项目名称。

**Architecture:** 确认条放进 `ai-engineer-composer`，复用 `composer-foot` + `ai-engineer-icon-btn`。去掉 `operation-project-bound-name`。编辑仍走侧栏铅笔。

**Tech Stack:** `AiEngineerPanel.tsx`、lucide `X`/`Check`、现有 composer chrome

## Global Constraints

- 不新开颜色或字号。不用 `.form-row button { flex: 1 }`。
- 侧栏仍可编辑项目。页签仍显示项目名。

---

## 要保住的旧行为

- 确认仍写入当前项目。先不保存仍关掉确认条。
- 加号仍新建。侧栏铅笔仍打开项目卡片。
- 页签名称仍表示当前项目。

## 架构

| 文件 | 职责 |
|---|---|
| `AiEngineerPanel.tsx` | 确认条进 composer；去掉标题栏工程名 |
| chrome / e2e | 对应断言 |

## 设计

确认条：左侧说法（一行省略），右侧 × 放弃、勾确认。在输入框卡片顶部。聊天右上角只留查找等图标和 MCP，不再写「机器人SCADA」。

---

## 任务

### Task 1: 确认条图标化，去掉标题栏工程名

- [x] 测试：面板无 bound-name；确认条无 form-row；有 icon-btn；e2e 用页签和侧栏编辑。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。
