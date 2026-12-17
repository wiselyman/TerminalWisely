# wry WebView.url 空指针闪退 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 打开 Home 网页项目不再因 `WKWebView.URL()` 为 nil 而进程 panic。

- [x] 生产代码不调用 `webview.url()` / `wv.url()`；`navigate` 用 `last_loaded_url`；`on_page_load` 用 payload + 记下的地址。

**Architecture:** 禁止对子 WebView 调 wry `url()`。当前页用会话里记下的地址比较。

**Tech Stack:** Rust `#[cfg(test)]`。

## 要保住的旧行为

- 绑定网页项目仍能打开入口 URL。
- 已在同一地址则不重复 navigate。
- 宽页面仍 fit-width；iframe 不把主文档 zoom 打闪。

## 架构

- `browser.rs` 生产代码不调用 `webview.url()` / `wv.url()`。
- `navigate` 用 `last_loaded_url` 判断是否同一页。
- `on_page_load` 用 payload URL，不再读 WKWebView.URL。

## 设计

- 新建子 WebView 后立刻打开登录页：进程不崩。
- 同一项目再绑一次：不重载。
