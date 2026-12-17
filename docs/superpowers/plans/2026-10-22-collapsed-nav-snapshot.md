# 收起菜单进快照、工具名不撑出 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Home 浏览器 snapshot 能读到收起侧栏入口的名字（title / 被藏起的文字 / menuitem），不靠截图、不点名某个菜单。工具行里的英文工具名换行留在气泡内。确认条仍只在 `operation_task_propose` 之后出现。

**Architecture:** 改 `homeBrowserDom.ts` 的 snapshot 标签与选择器；改 `.ai-engineer-tool-row summary` 换行。测试用 jsdom 通用菜单，不用站点字段名。

**Tech Stack:** vitest jsdom `homeBrowserDom`；`chromeContract` 断言 CSS。

## Global Constraints

- 不为某个菜单名或某个系统写分支。
- 不为 Element UI / Ant 的 class 开白名单。
- 确认条不改触发时机。

---

## 要保住的旧行为

- snapshot 仍给可见可点控件打 `data-tw-ref`，并返回 tree。
- `display:none` 的控件仍不进入 tree。
- 工具行仍是现有 `ai-engineer-tool-row`，确认条仍在输入框上方。
- 有 aria-label 或可见 innerText 的按钮名字不变。

## 架构

| 文件 | 职责 |
|---|---|
| `homeBrowserDom.ts` | 标签补 title、空 innerText 时用 textContent；选择器含 `[role=menuitem]` |
| `homeBrowserDom` jsdom 测试 | 图标+title、子节点 display:none、menuitem |
| `App.css` / `chromeContract.test.ts` | summary 换行，kind 可折 |

## 设计

用户走通查询页时，收起的左侧图标入口仍应出现在 snapshot 的名字里，模型才能点进去。走通并 `operation_task_propose` 之后，输入框上方才出现「确认这条任务」。聊天里中文意图后面的 `home_browser_*` 折到气泡内，不横向撑出。

---

## 任务

### Task 1: snapshot 读出收起入口的名字

- [x] jsdom：只有 title 的图标链接出现在 tree。
- [x] jsdom：文字在 `display:none` 子节点里仍出现在 tree。
- [x] jsdom：`role=menuitem` 进入 tree。
- [x] 实现最少代码。

### Task 2: 工具名留在气泡内

- [x] chromeContract：`.ai-engineer-tool-row summary` 换行；`.ai-engineer-tool-kind` 可折。
- [x] 改 CSS。
- [x] 更新 TEST_MATRIX。
- [x] `./scripts/run-all-tests.sh` 通过。
