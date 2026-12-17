# 工程名打开项目对话框 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 去掉 Home 聊天标题栏里无说明的文件夹图标。已绑定工程名可点，打开现有项目对话框，里面列出已确认技能点。

**Architecture:** `AiEngineerPanel` 绑定后只留工程名按钮。侧栏 EntityRow 仍用 FolderKanban。测试改点 `operation-project-bound-name`。

**Tech Stack:** 现有 `ai-engineer-find-count`、`Modal`、connection-form

## Global Constraints

- 不新开字号或颜色。
- 侧栏仍无 `operation-project-task-list`。
- 对话框仍列出已确认技能点。

---

## 要保住的旧行为

- 标题栏加号仍新建项目。
- 侧栏项目行仍可选中、删除。
- 绑定后工具栏仍显示工程名。

## 架构

| 文件 | 职责 |
|---|---|
| `AiEngineerPanel.tsx` | 去掉 FolderKanban；工程名按钮打开对话框 |
| `chromeContract.test.ts` | 面板不含 FolderKanban |
| `e2e/operation-project.spec.ts` | 点工程名打开对话框 |

## 设计

点「机器人SCADA」打开项目对话框。已确认技能点在对话框 `modal-hint`。没有绑定工程时标题栏不加文件夹，用加号新建。

---

## 任务

### Task 1: 去掉无说明文件夹，工程名打开项目

- [x] 测试：chromeContract 面板不含 FolderKanban；e2e 点 bound-name 打开对话框并看到技能点。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。
