# Home 网页不盖侧栏聊天 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 中间网页既不压左右栏，也不挡住展开侧栏。

**Architecture:** Home 显示仍用 iframe，但宽高用槽的像素，不用 `100%`（WKWebView 里百分比会变成窗口 `100vw`）。Native 子 WebView 不再停在 `home-work-web-content`；隐藏时清掉上次大矩形，避免 hide→show 盖住侧栏。

**Tech Stack:** TypeScript Vitest、Rust `#[cfg(test)]` 源码扫描、Playwright、现有 `--tw-*`。

## 要保住的旧行为

- Home 网页仍是 `home-work-web-frame` iframe，不是 native overlay。
- Host Browser 仍停在 `host-browser-content`。
- 绑定本机运维仍是命令面。
- 标题栏「展开侧栏」在 Home 仍能打开项目列表。
- 命令面执行卡、聊天隔离不变。

## 架构

| 落点 | 职责 |
|------|------|
| `homeNativeBrowser.ts` | `nativeBrowserDockSlotSelector`、`homeWebFrameBox`、park 1×1 |
| `browserStore.ts` `readContentSlotBounds` | 只认 Host Browser 槽 |
| `hideHomeNativeOverlay` / `parkNativeOverlay` | hide + 1×1，清掉可绘制 bounds |
| `HomeWebSurface` | ResizeObserver 把 iframe 设成槽像素 |
| `browser.rs` `set_visible(false)` / `ensure_local_tab` / `activate_tab` | 本地会话隐藏，不 wake 到旧大矩形 |

## 设计

- 打开「机器人SCADA」：仪表盘只在中间工作面。左侧项目列表、右侧聊天可点。
- 收起后再点标题栏展开：项目列表出现，不被网页挡住。

### Task 1: Native 不停 Home 槽、隐藏清 bounds

- [ ] 失败测试：dock 选择器不含 `home-work-web-content`；local ensure/activate 不 wake；hide 后 bounds 不可绘制
- [ ] 实现 selector、park、Rust hide
- [ ] 测绿

### Task 2: iframe 像素尺寸

- [ ] 失败测试：`homeWebFrameBox`；chromeContract 含 `homeWebFrameBox`；e2e 展开侧栏仍见项目列表
- [ ] HomeWebSurface 按槽设宽高
- [ ] 测绿
