# Home 工作面全功能浏览器（像人操作）

## 目标

Home 左栏「网页」工作面成为本机网页任务的主浏览器：模型与用户看同一页，并能像人一样导航、观察、点击、输入、滚动、等加载、管页签、选下拉、上传/下载。不依赖另开窗外浏览器 MCP 完成同一任务。

## 非目标（本规格）

- 本轮**不**嵌真 Chrome / CEF（体积与跨平台成本高；列为阶段 5 评估）。
- 不做 Home 与 SSH 主机 Browser 页签同构。
- 不保证自动过滑块/图形验证码（提示用户在左栏手过）。
- 不安装或依赖浏览器扩展。
- 不在提示/代码里点名某一款用户 MCP 产品做黑白名单；继续用「工具形状」过滤另开窗外浏览器的页面自动化工具。

## 决策摘要

| 项 | 选择 |
|----|------|
| 驱动对象 | **A**：左栏本机子 WebView（`session_id=local`） |
| 能力范围 | **C**：核心操作 + 页签 + select/hover/按键 + 上传/下载 |
| 落地策略 | **分阶段**：规格一次写全 C；实现按里程碑；不够再评估嵌 Chromium |
| 与 Codex | 桌面 Codex 内置浏览 ≈ 应用内 Chromium；CLI ≈ Playwright MCP。本产品先自建工作面注入式操控，对齐「所见即所控」，而非一上来嵌 CEF |

## 要保住的旧行为

- Home 仍是 `LOCAL_CHAT_SESSION`，打开不发起 SSH；无收起聊天按钮。
- 主机侧栏聊天、主机 SOCKS Browser、终端页签不变。
- 左栏网页 / 命令 / 文件 + 钉住 + 可拖分割条保留。
- Home+主机/K8s 侧栏收起、Home+DB 展开保留。
- 已有 `home_browser_navigate` / `home_show_file` 行为保留并扩展为工具族。
- 列出工作面网页工具时，仍不向模型暴露「另开窗外浏览器」的用户 MCP 页面工具（形状过滤，不点名产品）。
- UI 复用 `--tw-*`、`empty-state`、现有工具栏高度。

## 架构

```
模型 → home_browser_*（sidecar schema + prompts）
     → awaiting_host
     → toolBridge → Tauri browser.rs（local，无 SOCKS）
     → 子 WebView：navigate / eval（快照·点击·输入·滚动·等待）/ 页签
     → 结果回聊天；URL/标题同步左栏地址栏
```

| 落点 | 职责 |
|------|------|
| `agent-sidecar/app/tools/schema.py` | `home_browser_*` 工具表 |
| `agent-sidecar/app/agent/prompts.py` | 本机网页步骤只用工作面工具 |
| `agent-sidecar/app/agent/loop.py` + `tools_dispatch.py` | awaiting_host；继续过滤窗外页面自动化 MCP |
| `src/lib/aiEngineer/toolBridge.ts` | 执行并回写 store |
| `src/stores/homeWorkSurfaceStore.ts` / `browserStore.ts` | 表面切换、local session 页签与导航 |
| `src-tauri/src/browser.rs` | local ensure；eval 注入快照与操作；上传/下载衔接 |

元素定位：`home_browser_snapshot` 返回稳定 **ref**；后续 click/fill 等**只接受**最近一次有效快照中的 ref。导航、页签切换、整页 reload 会使既有 ref 失效，模型须重新 snapshot。禁止把模型臆造的 CSS/XPath 当作唯一定位手段（实现内部可将 ref 映射到选择器）。

## 设计

### 用户路径

1. 用户在 Home 描述网页任务（如打开百度并检索）。
2. 模型调用 `home_browser_*`；左栏切到「网页」（未钉住时）。
3. 用户可随时在左栏手点、输密码、过验证码。
4. 命令/文件表面逻辑不变。

### 工具清单（规格全量；实现分里程碑）

全部工具名以 `home_browser_` 为前缀（与现有 `home_browser_navigate` 一致）。下表为语义；最终 schema 名可细调但须带此前缀。

| 组 | 工具 |
|----|------|
| 导航 | `home_browser_navigate`、`home_browser_back`、`home_browser_forward`、`home_browser_reload`、`home_browser_get_url` |
| 感知 | `home_browser_snapshot`（可访问树；截图可选、可后置）、`home_browser_wait` |
| 操作 | `home_browser_click`、`home_browser_type` / `home_browser_fill`、`home_browser_select_option`、`home_browser_hover`、`home_browser_press_key`、`home_browser_scroll` |
| 页签 | `home_browser_tab_list`、`home_browser_tab_new`、`home_browser_tab_select`、`home_browser_tab_close` |
| 文件 | `home_browser_upload`（file input + 本机路径）、`home_browser_download`（触发并回报路径，对齐下载目录设置） |

### 成功 / 失败

- **成功**：左栏 URL/内容与工具结果一致；聊天工具名为 `home_browser_*`。
- **失败**：工具结果报错；左栏可停在上一状态；不可自动化步骤明确让用户在左栏完成。

### 里程碑

1. 导航 + snapshot + click + type/fill + scroll + wait（跑通百度检索类任务）
2. 页签 + 前进后退刷新
3. select_option / hover / press_key
4. upload / download
5. **评估**：能力缺口是否值得嵌 Chromium / CEF（单独规格，不在本实现默认范围）

### 测试期望（写入后续五段计划）

- Vitest：工具参数、store 同步、ref 映射纯函数。
- Rust：local session eval/navigate 单测（能测的边界）。
- Pytest：local 工具表含 `home_browser_*`；有工作面工具时窗外页面自动化 MCP 仍被省略。
- E2E：Home 网页表面在 navigate/snapshot/click 后可见状态变化（mock Tauri）。
- 全量：`./scripts/run-all-tests.sh`。

### UI

- 复用现有 Home 网页条与工作面壳；不为浏览器工具另做网页风对话框。
- 下载状态若需展示，落在现有状态栏/下载设置语义内，不新开色板。

## 与前期实现的关系

- 保留并增强现有 `home_browser_navigate` 与「有工作面则省略窗外页面 MCP」的闸门。
- 撤销「仅 navigate 即够用」的产品假设；全功能闭环以本规格为准。
