# 技能点对话框加宽、图标删除 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 技能点对话框用已有 `modal-wide`。每条说法和删除图标同一行，关闭只用标题栏 ×，不再用整行文字按钮把布局挤换行。

**Architecture:** `OperationSkillDialog` 复用 `saved-item` + `saved-item-delete`。步骤仍是 connection-form 只读字段。

**Tech Stack:** Modal `wide`、`saved-item`、`OperationSkillDialog.tsx`

## Global Constraints

- 不新开宽度、颜色、字号。用 `modal-wide` 和现有删除图标。
- 对话框仍是 Modal + connection-form。
- 侧栏仍无 `operation-project-task-list`。

---

## 要保住的旧行为

- 页签图标仍打开技能点列表。
- 有步骤的任务仍逐条显示打开/填写/点击。
- 没有步骤仍提示还不能回放，仍可删除。
- 标题栏 × 仍关闭对话框。

## 架构

| 文件 | 职责 |
|---|---|
| `OperationSkillDialog.tsx` | wide；说法+删除同一行；去掉文字关闭/删除 |
| `modalChrome.test.ts` / e2e | 对应断言 |

## 设计

对话框 `wide`（560px）。每条：左侧说法，右侧垃圾桶图标（与主机列表相同）。有步骤时下面只读字段。不能回放的提示在该行下面。关闭只用右上角 ×。

---

## 任务

### Task 1: 加宽与图标行

- [x] 测试：对话框 `wide`、`saved-item-delete`、无文字关闭；e2e 点图标删除、点 × 关闭。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。
