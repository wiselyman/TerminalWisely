# SPA 哈希地址同步 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 登录或站内路由只改 hash / history 时，地址栏和 `home_browser_get_url` 显示页面真实 `location.href`，而不是停在上一次整页加载的地址。不为某个登录路径写分支。绑定网页工程仍用系统地址打开，不被聊天里的其它站点盖掉。

**Architecture:** page-meta 脚本带上 `location.href`；导航回调和 snapshot/get_url/click 把该地址写回 tab。Home 地址栏跟 tab。提示词：不要只凭未变的 hash 判断页面没变。

**Tech Stack:** Rust `browser.rs`；vitest `browserPageChrome` / `toolBridge`；pytest 提示词。

## Global Constraints

- 不点名 sign-in 或任何站点路径。
- 打开工程仍用系统地址，不被历史聊天里的其它 URL 盖掉。

---

## 要保住的旧行为

- 绑定网页工程打开时仍是新建时填的系统地址。
- 地址栏有系统地址时仍只读（不能手改去别的站）。
- 空 title 的 page 事件不覆盖已有标题。
- snapshot 仍返回 tree。

## 架构

| 文件 | 职责 |
|---|---|
| `browser.rs` PAGE_META + on_navigation | 读 location.href；hash 导航发 page 事件 |
| `browserPageChrome.ts` | 与 PAGE_META 同步带 url |
| `toolBridge.ts` | get_url / snapshot / click 把 live href 写回 tab 和 Home 栏 |
| `prompts.py` | 页面是否变化看 snapshot，不看 hash 有没有改 |

## 设计

用户登录成功后，地址栏从 `#/…` 登录路由变成站点自己的下一页 hash。Agent 的 get_url 与栏上一致。模型若 snapshot 已是应用壳，不得因栏上还像登录地址就说没进去。

---

## 任务

### Task 1: live href 写回地址栏和 get_url

- [x] PAGE_META / 前端脚本含 `location.href`；parse 读出 url。
- [x] get_url 源码对页面 eval `location.href`。
- [x] snapshot/click 后同步 tab。
- [x] 提示词：未变的 hash 不能证明页面没变。
- [x] TEST_MATRIX；全量测试。
