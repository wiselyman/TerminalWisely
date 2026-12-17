# 快照先列出收起图标轨 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Home 浏览器 snapshot 能列出左侧/顶部收起图标轨上的入口（含无 `a`/`button`/`role` 的方块），名字来自 title、藏起的文字或含汉字的属性；这些行排在 tree 前面，避免被仪表盘上大量按钮挤掉。不为某个菜单名写分支。

**Architecture:** 只改 `homeBrowserDom.ts` 的 snapshot 脚本、配套 jsdom、以及一句通用 prompt。`toolBridge` 仍返回 `tree`。

**Tech Stack:** vitest jsdom；pytest 提示词断言。

## Global Constraints

- 产品代码不出现「数字化监控」或任何站点菜单名。
- 不为 Element / Ant 的 class 开白名单。

---

## 要保住的旧行为

- snapshot 仍给可点控件打 `data-tw-ref`，有 title 的链接、menuitem、藏起子节点文字仍出现在 tree。
- `display:none` 的控件仍不进入 tree。
- 确认条仍只在 `operation_task_propose` 之后出现。

## 架构

| 文件 | 职责 |
|---|---|
| `homeBrowserDom.ts` | 左/顶栏图标尺寸节点；标签爬父级；tree 先 chrome 后页面 |
| `homeBrowserDom.snapshot.test.ts` | 左侧 pointer 方块 + 名字排在后面的按钮之前 |
| `prompts.py` / `test_tw_mcp_tools.py` | 先点 chrome 上同名 ref，不要把仪表盘当成没有该页 |

## 设计

用户说打开某页时，snapshot 开头应能看到该入口的名字（即使侧栏收成图标）。模型点对应 ref，而不是在仪表盘画布上滚动或问用户入口在哪。

---

## 任务

### Task 1: 图标轨进快照并排在前面

- [x] jsdom：左侧 `cursor:pointer` 方块、文字在 `visibility:hidden` 子节点 → tree 含该名字。
- [x] jsdom：该名字出现在右侧一排按钮之前。
- [x] 实现最少代码。

### Task 2: 提示词

- [x] 提示：先点 snapshot 里左/顶栏同名 ref；有 ref 就不要问入口在哪。
- [x] TEST_MATRIX；`./scripts/run-all-tests.sh`。
