# Home 工作面全功能浏览器 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home 左栏子 WebView 支持像人一样的网页操作（snapshot/click/fill/scroll/wait + 页签 + select/hover/按键 + 上传/下载），模型与用户看同一页；不嵌 CEF，不依赖另开窗外浏览器 MCP。

**Architecture:** Sidecar 暴露 `home_browser_*` → `awaiting_host` → `toolBridge` → 既有 `browserStore`（`session_id=local`）+ 新 `browser_eval_json`（Rust `eval_with_callback`）。页面内注入脚本打 `data-tw-ref`、产出可访问树；操作只接受最近一次有效 snapshot 的 ref。形状过滤窗外页面自动化 MCP 的闸门改为「任一 `home_browser_*` 在表内」。

**Tech Stack:** Tauri `browser.rs`、React/Zustand、sidecar schema/prompts/dispatch、Vitest、pytest、Playwright。

**Spec:** `docs/superpowers/specs/2026-10-16-home-work-surface-browser-full-design.md`

## Global Constraints

- 不嵌真 Chrome / CEF（里程碑 5 仅评估文档，不实现）。
- 不点名具体用户 MCP 产品做黑白名单；继续短名形状过滤。
- 不做 Home 与 SSH 主机 Browser 同构。
- UI 复用 `--tw-*`、现有 Home 网页条；不为浏览器工具另开网页风对话框。
- 禁止硬编码任务特判 / 软件白名单。
- 提交作者保持用户身份；不写 Cursor trailer（仅在用户要求提交时执行 commit 步）。

---

## 要保住的旧行为

- Home 仍是 `LOCAL_CHAT_SESSION`，打开不发起 SSH；无收起聊天按钮。
- 主机侧栏聊天、主机 SOCKS Browser、终端页签、右侧执行卡片/批准/停止不变。
- 左栏网页 / 命令 / 文件 + 钉住 + 可拖分割条保留。
- Home+主机/K8s 侧栏收起、Home+DB 展开保留。
- `home_browser_navigate` / `home_show_file` 仍可用；navigate 语义不变（URL 可含检索词）。
- 列出任一 `home_browser_*` 时，窗外页面自动化用户 MCP 工具仍不进模型工具表（形状过滤）。
- 无 Home 网页工具时，用户 MCP 浏览器工具行为与现在一致。

## 架构

| 文件 | 职责 |
|------|------|
| `src/lib/aiEngineer/homeBrowserDom.ts` | 注入用 JS 字符串 + 纯函数：解析 snapshot、校验 ref、拼 action 脚本 |
| `src-tauri/src/browser.rs` + `commands/mod.rs` | `eval_json(session, script) -> String`；导航已有 back/forward/reload；页签已有 ensure/activate/close |
| `agent-sidecar/app/tools/schema.py` | 全部 `home_browser_*` OpenAI tools（仅 local） |
| `agent-sidecar/app/agent/tools_dispatch.py` | 新工具名 → `_home_work_surface_tool` |
| `agent-sidecar/app/agent/loop.py` | `_home_work_surface_browser_listed` 改为任一 `home_browser_` 前缀；拒绝文案可提 snapshot/click |
| `agent-sidecar/app/agent/prompts.py` | 本机网页步骤用工作面工具族（观察→操作→再观察） |
| `src/lib/aiEngineer/toolBridge.ts` | 执行各 `home_browser_*`，回写 URL/表面 |
| `src/lib/aiEngineer/hostTools.ts` | `name.startsWith("home_browser_")` |
| `src/lib/aiEngineer/syncHomeWorkSurface.ts` | 任意 `home_browser_*` → 切 web（未钉住） |
| `src/lib/aiEngineer/chatClient.ts` | 工具展示名/图标分支覆盖新名称 |
| 测试 | vitest DOM 脚本契约；Rust eval 边界；pytest schema/omit；e2e mock invoke |

依赖方向：sidecar 只声明工具与 awaiting_host；页面 DOM 逻辑在前端模块字符串里，由 Rust eval 执行；不把页面选择器写进 sidecar。

## 设计

### 用户路径

1. Home 聊天描述网页任务 → 模型 `home_browser_navigate` → 左栏网页。
2. `home_browser_snapshot` → 可访问树 + ref → `click` / `fill` / `scroll` / `wait`。
3. 用户可随时在左栏手点、输密码、过验证码。
4. 页签 / 前进后退 / 下拉 / 上传下载按里程碑逐步可用。

### 成功 / 失败

- 成功：左栏 URL/内容与工具结果一致；聊天工具名为 `home_browser_*`。
- 失败：工具 JSON `ok:false` + `error`；左栏可停在上一状态；验证码等明确让用户在左栏完成。

### Ref 规则

- Snapshot 给可见可交互节点打 `data-tw-ref="eN"`，树文本带 `[ref=eN]`。
- Click/fill 等只接受这些 ref；未知 ref → 错误，提示重新 snapshot。
- `navigate` / `reload` / 换页签 → 视为 ref 失效（页面脚本随文档销毁；模型须重 snapshot）。

### 里程碑与任务映射

| 里程碑 | 任务 |
|--------|------|
| 1 核心闭环 | Task 1–5 |
| 2 页签 + 历史导航 | Task 6 |
| 3 select/hover/按键 | Task 7 |
| 4 上传/下载 | Task 8 |
| 5 CEF 评估 | Task 9（仅文档，不改产品代码） |
| 收口 | Task 10 |

---

## 任务

### Task 1: 页面 DOM 注入脚本（纯 TS，可单测）

**Files:**
- Create: `src/lib/aiEngineer/homeBrowserDom.ts`
- Test: `src/lib/aiEngineer/homeBrowserDom.test.ts`

**Interfaces:**
- Produces:
  - `HOME_BROWSER_SNAPSHOT_JS: string` — 在页面执行后返回 JSON 字符串：`{ ok, url, title, tree, refs: Record<string, {tag,role,name}> }`
  - `homeBrowserActionJs(action: HomeBrowserAction): string` — 返回可 eval 的 IIFE，结果 JSON：`{ ok, error?, url? }`
  - `type HomeBrowserAction = { type: "click"|"fill"|"type"|"scroll"|"wait"; ref?: string; text?: string; ... }`
  - `parseHomeBrowserEvalJson(raw: string): unknown` — 解开 eval_with_callback 可能多包一层引号的结果

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import {
  HOME_BROWSER_SNAPSHOT_JS,
  homeBrowserActionJs,
  parseHomeBrowserEvalJson,
} from "./homeBrowserDom";

describe("homeBrowserDom", () => {
  it("snapshot script stamps data-tw-ref and returns tree text", () => {
    expect(HOME_BROWSER_SNAPSHOT_JS).toContain("data-tw-ref");
    expect(HOME_BROWSER_SNAPSHOT_JS).toContain("JSON.stringify");
  });

  it("click action targets data-tw-ref", () => {
    const js = homeBrowserActionJs({ type: "click", ref: "e3" });
    expect(js).toContain('[data-tw-ref="e3"]');
    expect(js).toContain(".click(");
  });

  it("fill action sets value on ref", () => {
    const js = homeBrowserActionJs({
      type: "fill",
      ref: "e2",
      text: "hello",
    });
    expect(js).toContain('[data-tw-ref="e2"]');
    expect(js).toContain("hello");
  });

  it("parse unwraps double-encoded JSON string", () => {
    const inner = JSON.stringify({ ok: true, tree: "root" });
    expect(parseHomeBrowserEvalJson(JSON.stringify(inner))).toEqual({
      ok: true,
      tree: "root",
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/lib/aiEngineer/homeBrowserDom.test.ts`  
Expected: FAIL (module not found)

- [ ] **Step 3: Write minimal implementation**

在 `homeBrowserDom.ts`：

- Snapshot：遍历 `document.body` 下可见的 `a,button,input,textarea,select,[role=button],[role=link],[role=textbox]` 等，跳过 `display:none` / 零尺寸；赋 `e1…`；树文本类似 `- button "搜索" [ref=e5]`；`JSON.stringify` 整包返回。
- `click`：`querySelector('[data-tw-ref="…"]')` → `el.click()`。
- `fill`：设 `value` 并 `dispatchEvent(input/change)`；`type` 可逐字或等同 fill（规格允许两者，实现可先 fill 语义）。
- `scroll`：`el.scrollIntoView` 或 `window.scrollBy`。
- `wait`：页面侧短轮询 `document.readyState` 或固定 `setTimeout` 包在 Promise（若 eval 不支持 async，改由宿主 sleep，见 Task 4）。
- `parseHomeBrowserEvalJson`：若 `JSON.parse(raw)` 得 string，再 parse 一次（对齐 `browser.rs` `parse_page_meta_json`）。

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- --run src/lib/aiEngineer/homeBrowserDom.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**（仅当用户要求提交时）

```bash
git add src/lib/aiEngineer/homeBrowserDom.ts src/lib/aiEngineer/homeBrowserDom.test.ts
git commit -m "$(cat <<'EOF'
Add Home work-surface browser DOM inject helpers.

EOF
)"
```

---

### Task 2: Rust `browser_eval_json`（local/host 共用）

**Files:**
- Modify: `src-tauri/src/browser.rs`
- Modify: `src-tauri/src/commands/mod.rs`
- Modify: `src-tauri/src/lib.rs`（若需 register command）
- Test: `src-tauri/src/browser.rs` 内 `#[cfg(test)]` 解析/校验辅助；能跑的单测测纯函数

**Interfaces:**
- Consumes: 已有 session webview label 查找
- Produces: `BrowserManager::eval_json(&self, app, session_id, tab_id: Option<&str>, script: &str) -> AppResult<String>`
- Tauri: `browser_eval_json { sessionId, tabId?, script } -> String`

- [ ] **Step 1: Write the failing test**

在 `browser.rs` tests 模块增加（纯函数）：

```rust
#[test]
fn eval_json_result_unwraps_string_payload() {
    // 复用或抽出与 parse_page_meta_json 同风格的 unwrap
    let raw = serde_json::to_string("{\"ok\":true}").unwrap();
    let v: serde_json::Value = unwrap_eval_json_value(&raw).unwrap();
    assert_eq!(v["ok"], true);
}
```

若尚无 `unwrap_eval_json_value`，测试会失败。

- [ ] **Step 2: Run test to verify it fails**

Run: `cd src-tauri && cargo test eval_json_result_unwraps_string_payload -- --nocapture`  
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

1. 抽出 `unwrap_eval_json_value(raw: &str) -> AppResult<Value>`（处理双重编码）。
2. `eval_json`：解析当前 session 活动 webview → `eval_with_callback(script, …)` → oneshot/channel 等结果（超时 ~10s）→ 返回原始字符串给前端再 `parseHomeBrowserEvalJson`。
3. Command 包装与 `browser_navigate` 同风格；**允许** `session_id=local`（已有 `is_local_browser_session`）。

- [ ] **Step 4: Run test to verify it passes**

Run: `cd src-tauri && cargo test eval_json_result_unwraps_string_payload -- --nocapture`  
Expected: PASS

- [ ] **Step 5: Commit**（仅当用户要求提交时）

```bash
git add src-tauri/src/browser.rs src-tauri/src/commands/mod.rs src-tauri/src/lib.rs
git commit -m "$(cat <<'EOF'
Add browser_eval_json for work-surface page scripts.

EOF
)"
```

---

### Task 3: Sidecar schema + dispatch（里程碑 1 工具）

**Files:**
- Modify: `agent-sidecar/app/tools/schema.py`
- Modify: `agent-sidecar/app/agent/tools_dispatch.py`
- Modify: `agent-sidecar/app/runtime/tw_mcp.py`（若硬编码工具名列表则同步）
- Test: `agent-sidecar/tests/test_tw_mcp_tools.py`（或新建 `test_home_browser_tools.py`）

**Interfaces:**
- Produces constants（示例）:
  - `TOOL_HOME_BROWSER_SNAPSHOT = "home_browser_snapshot"`
  - `TOOL_HOME_BROWSER_CLICK = "home_browser_click"`
  - `TOOL_HOME_BROWSER_FILL = "home_browser_fill"`
  - `TOOL_HOME_BROWSER_TYPE = "home_browser_type"`
  - `TOOL_HOME_BROWSER_SCROLL = "home_browser_scroll"`
  - `TOOL_HOME_BROWSER_WAIT = "home_browser_wait"`
- 全部进 `local_openai_tools()`；全部映射 `_home_work_surface_tool`

参数约定：

| 工具 | required | 其它 |
|------|----------|------|
| snapshot | （无或可选 `intent`） | — |
| click | `ref` | |
| fill / type | `ref`, `text` | |
| scroll | 可选 `ref`；或 `dy` | |
| wait | 可选 `ms`（默认 1000，上限 15000）、可选 `text`（页面含文则返回） | |

- [ ] **Step 1: Write the failing test**

```python
def test_local_tools_include_home_browser_milestone1() -> None:
    from app.tools.schema import local_openai_tools

    names = {
        (item.get("function") or {}).get("name")
        for item in local_openai_tools()
    }
    for n in (
        "home_browser_navigate",
        "home_browser_snapshot",
        "home_browser_click",
        "home_browser_fill",
        "home_browser_type",
        "home_browser_scroll",
        "home_browser_wait",
    ):
        assert n in names
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd agent-sidecar && pytest tests/test_tw_mcp_tools.py::test_local_tools_include_home_browser_milestone1 -q`  
Expected: FAIL（缺新名）

- [ ] **Step 3: Write minimal implementation**

扩展 `local_openai_tools()` 工具列表；`TOOL_HANDLER_METHODS` 全部指向 `_home_work_surface_tool`。description 写明：操作前先 snapshot；只用返回的 ref；导航后重新 snapshot。

- [ ] **Step 4: Run test to verify it passes**

Run: 同上 → PASS；并跑 `pytest tests/test_tw_mcp_tools.py tests/test_user_mcp.py -q` 确认 omit 闸门仍绿。

- [ ] **Step 5: Commit**（仅当用户要求提交时）

```bash
git add agent-sidecar/app/tools/schema.py agent-sidecar/app/agent/tools_dispatch.py agent-sidecar/app/runtime/tw_mcp.py agent-sidecar/tests/
git commit -m "$(cat <<'EOF'
Expose Home work-surface browser milestone-1 tools.

EOF
)"
```

---

### Task 4: Host 执行路径（toolBridge + hostTools + sync）

**Files:**
- Modify: `src/lib/aiEngineer/toolBridge.ts`
- Modify: `src/lib/aiEngineer/hostTools.ts`
- Modify: `src/lib/aiEngineer/hostTools.test.ts`
- Modify: `src/lib/aiEngineer/syncHomeWorkSurface.ts`
- Modify: `src/lib/aiEngineer/syncHomeWorkSurface.test.ts`
- Modify: `src/lib/aiEngineer/chatClient.ts`（展示名）
- Test: 上述 `*.test.ts`

**Interfaces:**
- Consumes: `HOME_BROWSER_SNAPSHOT_JS`, `homeBrowserActionJs`, `parseHomeBrowserEvalJson`, `invoke("browser_eval_json", …)`
- Produces: `execHomeWorkSurfaceTool` 覆盖里程碑 1 全部名称

- [ ] **Step 1: Write the failing tests**

```ts
// hostTools.test.ts
expect(isHostExecutedTool("home_browser_snapshot")).toBe(true);
expect(isHostExecutedTool("home_browser_click")).toBe(true);

// syncHomeWorkSurface.test.ts
it("switches to web for home_browser_snapshot", () => {
  // same pattern as navigate: reveal web when not pinned
});
```

- [ ] **Step 2: Run to verify fail / assert gap**

Run: `npm test -- --run src/lib/aiEngineer/hostTools.test.ts src/lib/aiEngineer/syncHomeWorkSurface.test.ts`  
Expected: FAIL on new assertions

- [ ] **Step 3: Write minimal implementation**

1. `isHostExecutedTool`: `name.startsWith("home_browser_") || name === "home_show_file"`（保留 show_file）。
2. `syncHomeWorkSurface`: `name.startsWith("home_browser_")` → `reveal("web")`；仅 navigate 时 `setWebUrl`。
3. `execHomeWorkSurfaceTool`:
   - 公共：`reveal("web")`；`ensureForSession(LOCAL_CHAT_SESSION)`。
   - snapshot：`invoke("browser_eval_json", { sessionId: "local", script: HOME_BROWSER_SNAPSHOT_JS })` → parse → `{ ok, tree, url, title, _untrusted: true }`。
   - click/fill/type/scroll：拼 `homeBrowserActionJs` → eval → 结果。
   - wait：宿主 `await new Promise(r => setTimeout(r, ms))`，可选再 snapshot 检查 text；避免依赖页面 async eval。
4. 非 Tauri：返回 mock ok（与 navigate 测试环境一致），便于 vitest。

- [ ] **Step 4: Run tests**

Run: `npm test -- --run src/lib/aiEngineer/hostTools.test.ts src/lib/aiEngineer/syncHomeWorkSurface.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**（仅当用户要求提交时）

```bash
git add src/lib/aiEngineer/toolBridge.ts src/lib/aiEngineer/hostTools.ts src/lib/aiEngineer/hostTools.test.ts src/lib/aiEngineer/syncHomeWorkSurface.ts src/lib/aiEngineer/syncHomeWorkSurface.test.ts src/lib/aiEngineer/chatClient.ts
git commit -m "$(cat <<'EOF'
Execute Home browser tools via work-surface eval.

EOF
)"
```

---

### Task 5: Prompts + omit 闸门泛化

**Files:**
- Modify: `agent-sidecar/app/agent/prompts.py`
- Modify: `agent-sidecar/app/agent/loop.py`（`_home_work_surface_browser_listed` + 拒绝文案）
- Test: `agent-sidecar/tests/test_tw_mcp_tools.py`、`agent-sidecar/tests/test_user_mcp.py`

**Interfaces:**
- Produces: `_home_work_surface_browser_listed` 为真当任一 tool name `startswith("home_browser_")`

- [ ] **Step 1: Write the failing test**

```python
def test_home_work_surface_listed_if_any_home_browser_tool() -> None:
    # 构造 tools_for_interaction_mode 返回含 home_browser_snapshot 无 navigate 的列表
    # 断言 omit 仍生效；或单测抽出 helper:
    from app.tools.schema import is_home_browser_tool
    assert is_home_browser_tool("home_browser_snapshot")
    assert not is_home_browser_tool("home_show_file")
```

在 `schema.py` 增加：

```python
def is_home_browser_tool(name: str) -> bool:
    return name.startswith("home_browser_")
```

Prompt 测试：本机 system 含 `home_browser_snapshot` 与「observe then act」类句子（不点名 MCP 产品）。

- [ ] **Step 2: Run → FAIL**（helper / prompt 句缺失）

- [ ] **Step 3: Implement**

- `loop._home_work_surface_browser_listed` 用 `is_home_browser_tool`。
- 拒绝窗外自动化时文案改为使用工作面 `home_browser_*`（navigate/snapshot/click…）。
- `prompts.py`：有工作面浏览器工具时，打开站点用 navigate；页面内操作先 snapshot 再 click/fill；勿对同任务调用户 MCP 页面工具。

- [ ] **Step 4: Run** `pytest tests/test_tw_mcp_tools.py tests/test_user_mcp.py -q` → PASS

- [ ] **Step 5: Commit**（仅当用户要求提交时）

---

### Task 6: 里程碑 2 — 历史导航 + 页签

**Files:**
- Modify: `agent-sidecar/app/tools/schema.py`
- Modify: `agent-sidecar/app/agent/tools_dispatch.py`
- Modify: `src/lib/aiEngineer/toolBridge.ts`
- Test: `agent-sidecar/tests/test_tw_mcp_tools.py`

**Interfaces:**
- Tools: `home_browser_back`, `home_browser_forward`, `home_browser_reload`, `home_browser_get_url`, `home_browser_tab_list`, `home_browser_tab_new`, `home_browser_tab_select`, `home_browser_tab_close`
- Host: `browserStore.goBack|goForward|reload`；`newTab` / `closeTab` / 激活页签；`get_url` / `tab_list` 读活动 session bucket

- [ ] **Step 1: Write the failing test**

```python
def test_local_tools_include_home_browser_milestone2() -> None:
    from app.tools.schema import local_openai_tools
    names = {(item.get("function") or {}).get("name") for item in local_openai_tools()}
    for n in (
        "home_browser_back",
        "home_browser_forward",
        "home_browser_reload",
        "home_browser_get_url",
        "home_browser_tab_list",
        "home_browser_tab_new",
        "home_browser_tab_select",
        "home_browser_tab_close",
    ):
        assert n in names
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd agent-sidecar && pytest tests/test_tw_mcp_tools.py::test_local_tools_include_home_browser_milestone2 -q`  
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

Schema 各一条；dispatch → `_home_work_surface_tool`。`toolBridge`：

```ts
if (call.name === "home_browser_back") {
  await useBrowserStore.getState().goBack();
  return toolResult(true, "back");
}
// forward / reload 同理
if (call.name === "home_browser_get_url") {
  const tab = /* active local tab from browserStore */;
  return { ok: true, url: tab?.url ?? "", title: tab?.title ?? "", _untrusted: true };
}
if (call.name === "home_browser_tab_new") {
  useBrowserStore.getState().newTab(withBrowserScheme(String(call.arguments.url ?? "about:blank")));
  return toolResult(true, "tab_new");
}
// tab_list / tab_select / tab_close：读/写 browserStore 已有 API（activate 用现有 invoke）
```

换页签后不自动 snapshot；模型下一轮自己 snapshot。

- [ ] **Step 4: Run test to verify it passes** → PASS

- [ ] **Step 5: Commit**（仅当用户要求提交时）

---

### Task 7: 里程碑 3 — select / hover / press_key

**Files:**
- Modify: `src/lib/aiEngineer/homeBrowserDom.ts`
- Modify: `src/lib/aiEngineer/homeBrowserDom.test.ts`
- Modify: `agent-sidecar/app/tools/schema.py`
- Modify: `agent-sidecar/app/agent/tools_dispatch.py`
- Modify: `src/lib/aiEngineer/toolBridge.ts`

**Interfaces:**
- `home_browser_select_option`：`ref` + (`value` | `label`)
- `home_browser_hover`：`ref`
- `home_browser_press_key`：`key`（如 `Enter`），可选 `ref` 先 focus

- [ ] **Step 1: Write the failing test**

```ts
it("select_option action sets selectedIndex or value", () => {
  const js = homeBrowserActionJs({
    type: "select_option",
    ref: "e1",
    value: "zh",
  });
  expect(js).toContain('[data-tw-ref="e1"]');
  expect(js).toMatch(/value|selectedIndex/);
});

it("hover dispatches mouseover", () => {
  const js = homeBrowserActionJs({ type: "hover", ref: "e4" });
  expect(js).toContain("mouseover");
});

it("press_key dispatches KeyboardEvent", () => {
  const js = homeBrowserActionJs({ type: "press_key", key: "Enter", ref: "e2" });
  expect(js).toContain("KeyboardEvent");
  expect(js).toContain("Enter");
});
```

- [ ] **Step 2: Run → FAIL**

Run: `npm test -- --run src/lib/aiEngineer/homeBrowserDom.test.ts`

- [ ] **Step 3: Extend `HomeBrowserAction` + `homeBrowserActionJs`；schema 三工具；toolBridge 转发**

- [ ] **Step 4: vitest + pytest 工具名 → PASS**

- [ ] **Step 5: Commit**（仅当用户要求提交时）

---

### Task 8: 里程碑 4 — upload / download

**Files:**
- Create: `src/lib/aiEngineer/homeBrowserFiles.ts`（能力探测与路径辅助，可单测）
- Test: `src/lib/aiEngineer/homeBrowserFiles.test.ts`
- Modify: `src-tauri/src/browser.rs` / `commands/mod.rs`（仅当平台有可靠 API 时加 command；否则保持探测失败路径）
- Modify: `src/stores/downloadSettingsStore.ts`（只读既有下载目录）
- Modify: `agent-sidecar/app/tools/schema.py`、`tools_dispatch.py`
- Modify: `src/lib/aiEngineer/toolBridge.ts`

**Interfaces:**
- `supportsHomeBrowserUpload(): boolean` — 当前实现若无法设 `<input type=file>` 的 FileList，返回 false
- `home_browser_upload`：`ref` + `path` → 不支持时 `{ ok: false, error: "…请在左栏手动选择", _untrusted: true }`，**禁止**假成功
- `home_browser_download`：`ref` 或 `url`；支持则回报 `path`；否则同样明确 `ok: false`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import {
  homeBrowserUploadUnsupportedMessage,
  supportsHomeBrowserUpload,
} from "./homeBrowserFiles";

describe("homeBrowserFiles", () => {
  it("exposes a clear Chinese/English error when upload is unsupported", () => {
    expect(homeBrowserUploadUnsupportedMessage()).toMatch(/左栏|manual/i);
  });
});
```

```python
def test_local_tools_include_home_browser_upload_download() -> None:
    from app.tools.schema import local_openai_tools
    names = {(item.get("function") or {}).get("name") for item in local_openai_tools()}
    assert "home_browser_upload" in names
    assert "home_browser_download" in names
```

- [ ] **Step 2: Run → FAIL**

- [ ] **Step 3: Implement**

1. 先落 schema + bridge：调用 `supportsHomeBrowserUpload()`；false 则返回 `homeBrowserUploadUnsupportedMessage()`。
2. 调研 Tauri/WKWebView/WebView2 是否能设 file 或挂钩下载；**有**则加 `browser_set_file_input` / download 事件并令 `supports*` 为 true。
3. 下载目录读 `downloadSettingsStore`；不新开 UI 色板。

- [ ] **Step 4: Tests PASS**（含不支持时 `ok: false`）

- [ ] **Step 5: Commit**（仅当用户要求提交时）

---

### Task 9: 里程碑 5 — CEF/Chromium 评估（仅文档）

**Files:**
- Create: `docs/superpowers/specs/2026-10-16-home-browser-embed-chromium-assessment.md`

**不改产品源码。**

内容须覆盖：注入式 WebView 在上传/跨站/反自动化上的缺口；嵌 CEF 的体积/签名/跨平台成本；与 Codex 桌面内置 Chromium 的对比；**建议：暂缓 / 启动**二选一及条件。

- [ ] **Step 1: 写评估文档**（无测试）

- [ ] **Step 2: Commit**（仅当用户要求提交时）

---

### Task 10: E2E、矩阵、全量

**Files:**
- Modify: `e2e/`（Home 相关 spec，mock `browser_eval_json` / navigate）
- Modify: `docs/TEST_MATRIX.md`
- Run: `./scripts/run-all-tests.sh`

- [ ] **Step 1: Failing e2e** — Home 打开后，模拟 host 工具 `home_browser_navigate` + `home_browser_snapshot` 后，左栏网页表面可见（`data-testid="home-work-web"` 等已有 testid）；断言不要求真网百度。

- [ ] **Step 2: 实现 mock / 钩子使 e2e 绿**

- [ ] **Step 3: 更新 `docs/TEST_MATRIX.md` 一行：Home 工作面全功能浏览器 ↔ 对应 vitest/pytest/e2e

- [ ] **Step 4: `node scripts/check-no-agent-hardcoding.mjs` PASS

- [ ] **Step 5: `./scripts/run-all-tests.sh` 看到本次通过输出

- [ ] **Step 6: Commit**（仅当用户要求提交时）

---

## 自检（对照规格）

| 规格项 | 任务 |
|--------|------|
| 驱动左栏 WebView（A） | 全文 |
| 工具族 C 分阶段 | Task 3–8 |
| ref + 失效规则 | Task 1、5 |
| 省略窗外页面 MCP | Task 5（泛化） |
| 不嵌 CEF | Task 9 仅评估 |
| 保住旧行为 | Task 5/10 回归 + 矩阵 |
| UI 壳一致 | 无新对话框；Task 8 错误走工具结果 |
