# Home 网页用 iframe 不再叠 native Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 「机器人SCADA」登录页在左栏稳定显示，不再因主窗口重绘而闪。

**Architecture:** Home 网页不再创建/显示 native child WKWebView。页面画在左栏 HTML `iframe` 里（与 E2E/非 Tauri 同一条路）。Host Browser（SSH SOCKS）仍用子 WebView。Agent 的 `home_browser_*` 若仍走 hidden native，本轮不在屏幕上露脸。

**Tech Stack:** 现有 `home-work-web-frame`、Vitest、Playwright。

## 要保住的旧行为

- 绑定网页项目仍打开入口 URL，地址栏只读。
- 绑定本机运维仍是命令面，没有网页。
- 未绑定时可在网页页签输入 URL 打开。
- Host Browser / SSH 子 WebView 不变。
- 对话框、分割条、侧栏列表 UX 不变。

## 架构

主窗口是 WKWebView。`main.add_child` 再叠一层，父页面每次合成（聊天、光标、React）子页面都会闪。zoom/show/debounce 挡不住这条合成路径。已经补了 6 次，是架构问题。

| 落点 | 职责 |
|------|------|
| `homeNativeBrowserShouldShow` | 永远 false：Home 不露 native overlay |
| `HomeWebSurface` | 有 URL 就渲染 iframe；删除 bounds/ensure/navigate/setNativeVisible 循环 |
| `applyBoundProjectWorkSurface` / Modal | 继续藏 native（shouldShow 为 false 时本来就会藏） |
| `toolBridge` Home | 不再 `setNativeVisible(true)` |

## 设计

- 点「机器人SCADA」：左栏 iframe 加载入口 URL，页面一次出现后不闪。
- 空 URL：仍是 `empty-state`。
- 若目标站 `X-Frame-Options` 禁止嵌入：iframe 空白（本轮接受；比不停闪优先）。Host Browser 不受影响。
