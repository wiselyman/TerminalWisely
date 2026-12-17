# Home browser login finish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用户给出账号密码后，Home 网页登录在「填表 → 点登录 → 一次快照」后结束；智能体和用户操作同一页，不再为核验会话开新标签或空转 `eval cancelled`。

**Architecture:** 提示词与 `home_browser_*` 观察类工具走已有 probe-streak 收束；Tauri 下 Home 网页把 native child 停在 `home-work-web-content` 槽内（与工具 eval 同一 WKWebView），非网页面仍 park 到 1×1。Playwright / 非 Tauri 仍用 iframe。

**Tech Stack:** `prompts.py`、`schema.py`、`probe_streak.py`、`homeNativeBrowser.ts`、`HomeWorkspace.tsx`、`browserStore.ts`、`browser.rs`、`toolBridge.ts`

## Global Constraints

- 不点名任何业务站点、账号或软件；登录收束是通用网页规则。
- 不为单个登录页写正则/关键词特判。
- 新界面沿用 Home 工作面现有槽和 `--tw-*`，不另做登录对话框。
- 侧栏 / 聊天仍不可被 native overlay 盖住：槽外 park 1×1。
- 只在 `main` 开发；不提交除非用户要求。

---

## 要保住的旧行为

- 打开 Home 网页工程仍把入口 URL 写进地址栏；Playwright 里 `home-work-web-frame` 仍可见（非 Tauri）。
- 运维 / 文件面不显示 native overlay；命令面仍是执行卡。
- Host Browser 仍停在 `host-browser-content`。
- 对话框打开时 native overlay 仍隐藏（`hideHomeBrowserWhileModal`）。
- `home_browser_fill` / `click` / `snapshot` 工具名与参数不变。
- 连续 `terminal_exec` / `web_*` 探查满 4 次仍强制收束。
- 用户没给出的密码、验证码仍让用户在左栏自己输入。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/harness/guards/probe_streak.py` | `home_browser_snapshot` / `wait` / `get_url` / `tab_list` / `tab_new` 等观察工具计入探查 streak |
| `agent-sidecar/app/tools/schema.py` | 观察 vs 变更工具分类；`tab_new` 说明禁止用来核验会话 |
| `agent-sidecar/app/agent/prompts.py` | 用户已给的凭据可 fill；提交后一次 snapshot；表单没了就停 |
| `src/lib/aiEngineer/homeNativeBrowser.ts` | 网页面 `shouldShow`；dock 选择器优先 Home 槽 |
| `src/stores/browserStore.ts` | 读 Home 槽 bounds；`ensureLocal` 后可显示 |
| `src/components/home/HomeWorkspace.tsx` | Tauri 网页面显示 native、不加载 iframe；其它面 park |
| `src/lib/aiEngineer/toolBridge.ts` | `ensureLocalBrowserSurface` 把 native 显示在槽内再 eval |
| `src-tauri/src/browser.rs` | `ensure_local_tab` / 本地 `activate_tab` 不再 hide + 写成 1×1 |
| 测试 | `test_probe_streak.py`、`test_tw_mcp_tools.py`、`homeNativeBrowser.test.ts`、`toolBridge.homeBrowser.test.ts`、Rust source scan、`chromeContract.test.ts`、`TEST_MATRIX.md` |

依赖：sidecar 提示/harness 不依赖 UI；UI native 显示依赖槽 bounds ≥ 32px。工具 eval 必须打在用户看见的那块 webview 上。

## 设计

用户路径：Home 网页工程 → 聊天说用已给的账号密码登录 → 左栏同一页出现表单填写与跳转 → 快照已不是凭据表时，聊天直接说已登录。

成功：左栏是登录后的应用；聊天不再出现 `home_browser_tab_new` / 空 URL / `browser eval cancelled` 循环。

失败：快照 `eval cancelled` 时根据上一次成功快照收束，不新开标签。验证码或未提供的密码：提示用户在左栏输入。

复用：Home 工作面 `home-work-web-content` 槽、现有 `Modal` 隐藏 native、probe-streak `[HARNESS] CONCLUDE_NUDGE`。

---

## 任务

### Task 1: 观察类 `home_browser_*` 计入 probe streak

**Files:**
- Modify: `agent-sidecar/tests/test_probe_streak.py`
- Modify: `agent-sidecar/app/harness/guards/probe_streak.py`
- Modify: `agent-sidecar/app/tools/schema.py`（若分类函数放这里）

- [ ] **Step 1: 写会失败的测试**

在 `test_probe_streak.py` 增加：连续 `home_browser_snapshot` + `home_browser_tab_new` + `home_browser_wait` + `home_browser_get_url` 的 streak ≥ 4，且 `should_force_probe_conclude` 为真；`home_browser_fill` / `home_browser_click` 打断 streak。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd agent-sidecar && python -m pytest tests/test_probe_streak.py -q`
Expected: FAIL，因为 `PROBE_TOOL_NAMES` 没有 `home_browser_*`。

- [ ] **Step 3: 最小实现**

把观察类 `home_browser_*`（snapshot、wait、get_url、tab_list、tab_new、tab_select、scroll、hover、back、forward、reload）加入 `PROBE_TOOL_NAMES`。fill / click / type / navigate / press_key / select_option / upload / download / tab_close 保持非探查。

- [ ] **Step 4: 跑测试确认通过**

Run: `cd agent-sidecar && python -m pytest tests/test_probe_streak.py -q`
Expected: PASS

### Task 2: 提示词与 tab_new 说明 — 提交后一次快照即停

**Files:**
- Modify: `agent-sidecar/tests/test_tw_mcp_tools.py`
- Modify: `agent-sidecar/app/agent/prompts.py`
- Modify: `agent-sidecar/app/tools/schema.py`

- [ ] **Step 1: 写会失败的测试**

`test_local_prompt_targets_this_computer`：本机提示含「用户消息里已给的用户名/密码用 fill」「提交后 snapshot 一次」「凭据表没了就结束」「不要为核验会话 tab_new」。`home_browser_tab_new` 的 description 含同一句禁止核验。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd agent-sidecar && python -m pytest tests/test_tw_mcp_tools.py::test_local_prompt_targets_this_computer tests/test_tw_mcp_tools.py -k tab_new -q`
Expected: FAIL

- [ ] **Step 3: 最小实现**

改 `SYSTEM_PROMPT_LOCAL` 里 home_browser 段：用户已写在消息里的凭据可以 `home_browser_fill`；验证码和未提供的密码仍让用户在左栏输入。提交/登录点击后只 snapshot 一次；快照不再是凭据表就结束，不要 `tab_new` / `get_url` / `tab_list` 再核验。snapshot 或 get_url 失败（cancelled / 空）时根据上一次成功快照回答，不要再开标签。`tab_new` description 写明：只在用户要再开一页时用，不用来核验刚才那次提交。

- [ ] **Step 4: 跑测试确认通过**

Run: `cd agent-sidecar && python -m pytest tests/test_tw_mcp_tools.py -q`
Expected: PASS

### Task 3: Home 网页面把 native 停在工作面槽内

**Files:**
- Modify: `src/lib/aiEngineer/homeNativeBrowser.test.ts`
- Modify: `src/lib/aiEngineer/homeNativeBrowser.ts`
- Modify: `src/stores/browserStore.homeNativeVisible.test.ts`
- Modify: `src/stores/browserStore.ts`
- Modify: `src/lib/chromeContract.test.ts`
- Modify: `src/components/home/HomeWorkspace.tsx`
- Modify: `src/lib/aiEngineer/toolBridge.homeBrowser.test.ts`
- Modify: `src/lib/aiEngineer/toolBridge.ts`

- [ ] **Step 1: 写会失败的测试**

`homeNativeBrowserShouldShow({ surfaceKind: "web" })` 为 true；运维/文件面仍 false。`nativeBrowserDockSlotSelector` 含 `home-work-web-content` 且仍含 `host-browser-content`。`chromeContract`：Tauri 网页面不加载 iframe（源码分支 `isTauriRuntime`）。`toolBridge`：`ensureLocalBrowserSurface` 在 Tauri 下会 `setNativeVisible(true)`（源码扫描或 mock）。`browserStore` 可以从 Home 槽读 bounds。

- [ ] **Step 2: 跑测试确认失败**

Run: `npm test -- --run src/lib/aiEngineer/homeNativeBrowser.test.ts src/stores/browserStore.homeNativeVisible.test.ts src/lib/chromeContract.test.ts src/lib/aiEngineer/toolBridge.homeBrowser.test.ts`
Expected: FAIL（当前 shouldShow 恒 false、dock 只有 Host Browser）

- [ ] **Step 3: 最小实现**

- `shouldShow`：`surfaceKind === "web"`，且绑定工程时 `projectKind` 缺省或为 `web`。
- dock 选择器：先 Home 槽，再 Host Browser 槽。
- `HomeWorkspace`：`kind === web` 且 Tauri 时 `setNativeVisible(true)` + 槽 bounds；不渲染 iframe `src`（空槽给 native）。非 Tauri 仍 iframe。其它 kind 调用 `hideHomeNativeOverlay`。
- `ensureLocalBrowserSurface`：ensure 之后 `setNativeVisible(true)`。
- 对话框关闭后 `shouldShow` 为 true 时仍恢复显示（已有 `hideHomeBrowserWhileModal`）。

- [ ] **Step 4: 跑测试确认通过**

Run: `npm test -- --run src/lib/aiEngineer/homeNativeBrowser.test.ts src/stores/browserStore.homeNativeVisible.test.ts src/lib/chromeContract.test.ts src/lib/aiEngineer/toolBridge.homeBrowser.test.ts src/lib/hideHomeBrowserWhileModal.test.ts`
Expected: PASS

### Task 4: 本地 tab 不再 hide 成 1×1（否则 eval cancelled）

**Files:**
- Modify: `src-tauri/src/browser.rs`

- [ ] **Step 1: 写会失败的测试**

改 `existing_local_tab_does_not_wake_surface` / `local_activate_tab_does_not_wake`：现有 local tab **不得** `hide_browser_surface`，也不得把 `last_css_bounds` 写成 1×1；activate 本地 tab 走 wake（有 drawable bounds 时）而不是 hide。保留「不要无 bounds 地 wake 出全窗口」：没有 drawable rect 时仍 hide。

- [ ] **Step 2: 跑测试确认失败**

Run: `cd src-tauri && cargo test existing_local_tab_does_not_wake_surface local_activate_tab_does_not_wake -- --nocapture`
Expected: FAIL（当前实现故意 hide）

- [ ] **Step 3: 最小实现**

`ensure_local_tab` 已有 webview：不要 hide，不要覆盖 last_css_bounds 为 1×1。`activate_tab` 本地：有 drawable bounds 则 wake，否则 hide。`set_visible(false)` 仍写成 1×1（侧栏安全）。

- [ ] **Step 4: 跑测试确认通过**

Run: `cd src-tauri && cargo test existing_local_tab local_activate_tab hiding_the_surface -- --nocapture`
Expected: PASS

### Task 5: 矩阵与全量

**Files:**
- Modify: `docs/TEST_MATRIX.md`

- [ ] **Step 1: 更新矩阵行**

Probe streak 行写上 `home_browser_*` 观察工具。Home 网页行改为：Tauri native 停在工作面槽；非 Tauri iframe；登录提交后一次快照收束。

- [ ] **Step 2: 全量测试**

Run: `./scripts/run-all-tests.sh`
Expected: PASS
