# Home WebView 画完就停手 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 打开「机器人SCADA」登录页一次出现后保持静止，不再周期性闪白或缩放跳动。

**Architecture:** 子 WebView 是 overlay，不是 HTML。画完之后禁止再 poke：不再 `wake`/`show`/`FIT_WIDTH`/`navigate`。先前几次补丁都只挡了一条 poke 路径，所以还会闪。

**Tech Stack:** Rust `#[cfg(test)]` 源码扫描、Vitest、现有 dock WebView。

## 要保住的旧行为

- 绑定网页项目仍打开入口 URL，native 网页能看见。
- 绑定本机运维仍是命令面，不露 native 网页。
- 对话框打开时网页让路；关掉后网页回来。
- 拖分割条：先藏，松手后回到新尺寸。
- 离开 Home 再回来：已加载的页直接 show，不重新 about:blank。
- 宽页面仍可在首次主文档 load 时 fit 一次。

## 架构

根因不是「少 debounce 了 50ms」。是 live WKWebView 被这几条路径反复碰：

1. `create_child_webview` 先 `about:blank` 再 `show`（白屏）。
2. `ensure_local_tab` 已存在仍 `wake`（`show` + `translateZ` 合成闪）。
3. `ensureForSession` 再 `activate_tab`，又 `wake` 一次。
4. `PageLoadEvent::Finished`（含同 path `/` 的 hash SPA iframe）反复跑 `FIT_WIDTH`，改 `documentElement.style.zoom`。
5. 同 URL `navigate` 仍 `show()`。

新规则：**一张文档只 fit 一次、只 show 一次。ensure 已存在的表面只改 bounds。**

| 落点 | 职责 |
|------|------|
| `FIT_WIDTH_EVAL` / `BROWSER_FIT_WIDTH_EVAL` | 每份 document 只跑一次（`window.__twFitDone`） |
| `ensure_local_tab` 已存在 | 只记 bounds，不 `wake` |
| `activate_tab` 刚创建 | 不 `wake`（等主文档 Finished） |
| `create_child_webview` | 不 `show` about:blank |
| `on_page_load` Finished | 非 about 首次：fit 一次，再 `show` 一次 |
| 同 URL `navigate` | 直接 return，不 `show` |
| `HomeWebSurface` | 首次创建不提前 `setNativeVisible`；已有表面才 restore show |

## 设计

- 点「机器人SCADA」：槽位空着，直到登录页 load-finished，页面一次出现，之后不再忽大忽小、不闪白。
- iframe / hash 心跳 / 聊天出字 / 窗口微抖：不允许再改 zoom，不允许再 hide→show。
- 关项目对话框、松分割条、切走再切回：允许一次 show。

### Task 1: FIT_WIDTH 每份文档一次

**Files:**
- Test: `src/lib/browserPageChrome.test.ts`, `src-tauri/src/browser.rs` tests
- Modify: `src/lib/browserPageChrome.ts`, `src-tauri/src/browser.rs` `FIT_WIDTH_EVAL`

- [ ] 会失败的测试：脚本含 `window.__twFitDone`，且在设 zoom 之后把它打成真。
- [ ] 实现：about 之后立刻 `if(window.__twFitDone)return;`；有效测量后无论是否改 zoom 都 `window.__twFitDone=1`。

### Task 2: 已存在的表面不 wake；空白页不 show；同 URL 不 show

**Files:**
- Test: `src-tauri/src/browser.rs` tests
- Modify: `ensure_local_tab`、`activate_tab`、`create_child_webview`、`navigate` skip、`on_page_load` Finished

- [ ] 会失败的测试（源码扫描）：
  - `ensure_local_tab` 在 `get_webview(&existing).is_some()` 到 `created: false` 之间不含 `wake_browser_surface`
  - `create_child_webview` 在 `add_child` 之后不含 `.show()`
  - `navigate` 的 `same_document_url` 命中分支不含 `.show()`
  - Finished 含 `__twFitDone` 或 `FIT_WIDTH_EVAL`，且首次非 about 才 `show`
- [ ] 实现按扫描断言改。

### Task 3: Home 首次不提前露白屏

**Files:**
- Test: `src/lib/chromeContract.test.ts` 或 `src/lib/aiEngineer/homeNativeBrowser.test.ts`
- Modify: `src/components/home/HomeWorkspace.tsx`, `src/lib/aiEngineer/homeNativeBrowser.ts`

- [ ] 会失败的测试：`homeNativeShowOnMount(false) === false`，`homeNativeShowOnMount(true) === true`；`HomeWorkspace.tsx` 不含 `if (gen === 1) setNativeVisible(true)`。
- [ ] 实现：ensure 前记下是否已有 `webviewLabel`；仅已有表面才 `setNativeVisible(true)`。首次由 Finished 露脸。
