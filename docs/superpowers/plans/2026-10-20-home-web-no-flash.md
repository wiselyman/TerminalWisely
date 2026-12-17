# Home 网页不再闪 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 绑定网页项目后登录页稳定显示，不再周期性闪白/缩放跳动。

**Architecture:** 页面适配缩放不再先把 `zoom` 打回 1；子 WebView 相同尺寸不再 `set_bounds`+`show`；Home 内容槽尺寸同步与地址栏 URL 解耦。

**Tech Stack:** TypeScript Vitest、Rust `#[cfg(test)]`、现有 dock WebView。

## 要保住的旧行为

- 未绑定 Home 网页页签仍露出工作面浏览器。
- 绑定网页项目仍打开入口 URL，无「打开」按钮、无工作面页签。
- 绑定本机运维仍是命令面，不露出 native 网页。
- 对话框打开时网页让路；关掉后仅网页项目把网页请回来。
- 宽页面仍按面板宽度缩小，不横向裁切。

## 架构

| 落点 | 职责 |
|------|------|
| `src/lib/browserPageChrome.ts` `computeFitWidthZoom` / `BROWSER_FIT_WIDTH_EVAL` | 按当前 zoom 反推内容宽，目标接近则不动；禁止先 `zoom=1` |
| `src-tauri/src/browser.rs` `FIT_WIDTH_EVAL` | 与 TS 脚本同步；iframe 的 load-finished 不 fit |
| `src-tauri/src/browser.rs` `set_bounds` / `CssRect` | 与上次相差不足 0.5px 则不 `set_bounds`、不 `show` |
| `src/stores/browserStore.ts` `syncBounds` | JS 侧同样跳过相同 rect，少一次 IPC |
| `src/components/home/HomeWorkspace.tsx` | 尺寸观察不依赖 `webUrl`；改地址只 navigate，不把 native 再 wake 一遍 |

## 设计

- 打开「机器人SCADA」：登录页一次到位，随后不再忽大忽小、也不周期性闪白。
- 右侧聊天出字、侧栏切换运维再回来：网页可以 hide→show 一次，不得进入缩放循环。
- 宽后台页仍缩小进左栏，只是不再先撑满再缩。
