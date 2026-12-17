# Home 网页尺寸同步防反馈 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 登录页稳定，不再因内容槽与子 WebView 互相改尺寸而循环闪。

**Architecture:** ResizeObserver 只在安静后同步一次；小于 8px 的抖动忽略；已在同一 URL 则不再 `navigate`。

**Tech Stack:** Vitest、Rust `#[cfg(test)]`。

## 要保住的旧行为

- 绑定网页项目仍打开入口 URL，native 网页能看见。
- 拖分割条、改窗口大小后网页仍跟着内容槽。
- 绑定本机运维仍不露 native 网页。
- 对话框打开时网页让路。

## 架构

| 落点 | 职责 |
|------|------|
| `homeNativeBrowser.ts` `debounceBoundsSync` | 尺寸变化只在安静后触发 |
| `browserStore` `browserDockRectsEqual` | 默认 8px 内视为没动 |
| `HomeWorkspace` HomeWebSurface | 观察槽位用 debounce，不再每次立刻 `set_bounds` |
| `browser.rs` `same_document_url` | 已在该页则不 `navigate` |

## 设计

- 打开「机器人SCADA」后登录页一次出现。聊天出字、子 WebView 自己改 overlay 都不再把页面打闪。
- 拉窗口或拖分割条：停手后再贴一次尺寸。
