# Home 命令面执行卡 chrome Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 本机运维左栏的命令和结果复用聊天执行卡，不再是白底上的一行 `$` 加原始 dump。

**Architecture:** `homeCommandView` 算出标题、净化命令、结果文本。`HomeCommandSurface` 套现有 `ai-engineer-exec-card is-expanded`。样式只在 `.home-work-command` 下覆盖 flex，继续用 `--tw-*`。

**Tech Stack:** TypeScript Vitest、Playwright、现有 `Modal` / 执行卡 / `--tw-*`。

## 要保住的旧行为

- 未绑定 Home 点「命令」页签仍是 `home-work-command-empty`。
- 绑定本机运维仍只露命令面，不出现 `home-work-web`。
- 最新 `terminal_exec` / `ai_exec` 仍把命令和 stdout 写进左栏；网页 / 文件面不变。
- 空状态仍用 `empty-state` + `homeWork.commandEmpty`。
- 聊天执行卡、Hosts 终端、网页 iframe 外观和交互不变。

## 架构

| 落点 | 职责 |
|------|------|
| `src/lib/aiEngineer/homeCommandView.ts` | 标题（intent → 注释 → 命令首词）、`sanitizeDisplayCommand`、unwrap + 通用 JSON 缩进、是否折叠长命令 |
| `src/stores/homeWorkSurfaceStore.ts` | `commandTitle`；`setCommand(command, output, title?)` |
| `src/lib/aiEngineer/syncHomeWorkSurface.ts` | 同步 `line.intent` 为 `commandTitle` |
| `src/components/home/HomeWorkspace.tsx` | `HomeCommandSurface` 渲染展开执行卡 |
| `src/App.css` | `.home-work-command` 内卡片铺满，结果区 `max-height: none` |
| `src/e2eBootstrap.ts` | `setHomeCommand` 供 Playwright 灌数据 |

## 设计

- 有命令或输出时：左栏一张展开的 `ai-engineer-exec-card`。标题栏是短名（工具 intent，否则命令首词），右侧「已完成」用现有 `ai-engineer-exec-status is-done`，`···` 复制命令。
- 命令行复用 `$` + `highlightShell`；超过折叠阈值时用现有 `ai-engineer-exec-command is-collapsible`。
- 结果是 `ai-engineer-exec-output`，铺满卡片剩余高度，等宽、可滚动。JSON stdout 只做通用缩进，不按软件名做表。
- 无命令无输出：仍是 `empty-state`。不为命令面新写颜色、圆角或网页风卡片。

### Task 1: 视图纯函数与 store 标题

- [ ] 失败测试：`homeCommandView` / `setCommand` 第三参 / sync 带 intent
- [ ] 实现 helper 与 store
- [ ] 测绿

### Task 2: 命令面套执行卡

- [ ] 失败测试：`chromeContract` 断言执行卡 class 与结果区铺满；e2e 灌入长命令后标题不是整行 shell
- [ ] `HomeCommandSurface` + CSS + `setHomeCommand`
- [ ] 测绿
