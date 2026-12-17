# Home 子 WebView 只在露脸时 show Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 绑定网页项目后登录页不再因尺寸同步而周期性闪白。

**Architecture:** `apply_webview_bounds` 只改位置。`show()` 只走 `set_visible`/`wake`。JS `setNativeVisible(true)` 已显示则不再 wake。

**Tech Stack:** TypeScript Vitest、Rust `#[cfg(test)]`。

## 要保住的旧行为

- 绑定网页项目仍打开入口 URL，native 网页能看见。
- 对话框打开时网页让路；关掉后网页回来。
- 拖分割条时网页先藏，松手后回到新尺寸。
- 绑定本机运维仍不露 native 网页。
- 宽页面仍按面板宽度缩小。

## 架构

| 落点 | 职责 |
|------|------|
| `apply_webview_bounds` | 只 `set_bounds`，不 `show` |
| `set_visible` / `wake_browser_surface` | 唯一 `show()` + compositor nudge |
| `browserStore.setNativeVisible` | 已显示且无待应用尺寸则不再 IPC |
| `syncBounds` 在 hide 后恢复 | 先 bounds 再 `set_visible(true)` |

## 设计

- 打开「机器人SCADA」：登录页一次出现，聊天区出字或窗口微抖不再闪白。
- 关项目对话框、松分割条：网页可以再 show 一次，不得进入 hide/show 循环。
