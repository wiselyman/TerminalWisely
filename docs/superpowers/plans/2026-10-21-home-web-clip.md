# Home 网页不压左右栏 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 中间网页只画在工作面槽里，不再压左侧栏或右侧聊天。

**Architecture:** Home 仍用 HTML iframe。给工作面和聊天栏加 `overflow: hidden` / `clip-path` / `isolation`，把 WKWebView 里 iframe 合成层裁在槽内。不为单个站点写特例。

**Tech Stack:** 现有 `--tw-*`、Vitest `chromeContract`、Playwright。

## 要保住的旧行为

- 绑定网页项目仍用 `home-work-web-frame` iframe，不叠 native child overlay。
- 绑定本机运维仍是命令面，没有网页。
- 右侧 Home 聊天仍铺满 `home-work-chat`，`transform: none`。
- 命令面执行卡、分割条、侧栏列表不变。

## 架构

| 落点 | 职责 |
|------|------|
| `src/App.css` `.home-workspace` | `overflow: hidden`，网页画不出主内容区 |
| `.home-work-surface` / `.home-work-web-content` / `.home-work-web-frame` | 裁切 iframe 合成层 |
| `.home-work-chat` | 独立层、不透明背景，压在泄漏之上 |
| `src/lib/chromeContract.test.ts` | 断言上述裁切 |
| `e2e/home-work-browser.spec.ts` | 工作面与聊天 layout 盒不相交 |

## 设计

- 打开「机器人SCADA」：仪表盘只出现在中间工作面。左侧项目列表、右侧聊天标题和输入框不被网页盖住。
- 复用现有桌面壳 token，不新开颜色或网页风遮罩。

### Task 1: 裁切 CSS

- [ ] 失败测试：chromeContract 要求 workspace/surface/web/chat 裁切；e2e 工作面右缘不超过聊天左缘
- [ ] 补 CSS
- [ ] 测绿
