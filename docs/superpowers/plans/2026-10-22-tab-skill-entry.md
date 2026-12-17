# 页签技能点入口 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 已确认技能点入口放在工程页签文字和关闭按钮之间。点开后每条任务单独列出说法和步骤（打开/填写/点击等），不再在项目表单里用一句 `·` 拼起来。

**Architecture:** 页签复用 `tab-home` 按钮。新对话框 `OperationSkillDialog` 用现有 Modal + connection-form。步骤文案由 `taskStepDescriptions` 生成。项目表单去掉技能点 hint。

**Tech Stack:** `App.tsx`、`OperationSkillDialog.tsx`、`operationProject.ts`、Modal、`tab-home`

## Global Constraints

- 不新开颜色或字号。页签按钮复用 `tab-home` / `tab-close` 那一套。
- 对话框用 Modal + connection-form，动作在右下角。
- 侧栏仍无 `operation-project-task-list`。
- 步骤只写可见标签，不写密码。

---

## 要保住的旧行为

- 点页签标题仍绑定该工程。
- 点 × 仍关闭页签。
- 加号仍新建项目；点聊天里工程名仍编辑卡片。
- 未确认任务不出现在技能点列表。

## 架构

| 文件 | 职责 |
|---|---|
| `operationProject.ts` | `taskStepDescriptions` |
| `SidebarIcons.tsx` | 页签列表图标，与 TabHomeIcon 同笔画 |
| `App.tsx` | 标题和 × 之间放技能点按钮 |
| `OperationSkillDialog.tsx` | Modal 列出说法 + 步骤 |
| `OperationProjectDialog.tsx` | 去掉拼在一起的技能点 |
| 测试 / i18n | 对应断言 |

## 设计

页签：`机器人SCADA` → 列表图标 → `×`。点图标打开「已确认技能点」。每条任务：说法作 label，下面每步一行 modal-hint（填写「账号」、点击「登录」）。没有任务时 empty-state。项目卡片对话框不再出现技能点那一行。

---

## 任务

### Task 1: 页签入口与分步说明

- [x] 测试：步骤描述含 fill/click 标签；chrome 页签在 close 前有 skills testid；项目表单不再含 skill-phrases；e2e 点页签图标看到步骤。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。
