# 技能点删除图标 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 删除仍是主机列表那只垃圾桶，不被 connection-form 的圆角文字按钮样式盖成空白块。

**Architecture:** 说法行用 `saved-list` + `saved-item`。步骤字段单独包 `connection-form`，删除按钮不进表单按钮规则。

**Tech Stack:** `OperationSkillDialog.tsx`、已有 `saved-item-delete`

## Global Constraints

- 不新开颜色或字号。
- 删除复用 `saved-item-delete`。

---

## 要保住的旧行为

- 点垃圾桶仍删除该技能点。
- 有步骤仍显示只读字段。
- 右上角 × 仍关闭。

## 架构

`OperationSkillDialog.tsx`：外层 `saved-list`，删除在 `saved-item` 上；`connection-form` 只包步骤。

## 设计

每条：左侧说法，右侧 26px 垃圾桶。不能回放的提示在行下。有步骤时下面才是表单字段。

---

## 任务

### Task 1: 删除图标不被表单按钮盖掉

- [x] 测试：删除在 saved-list/saved-item 上，不在 connection-form 里。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。
