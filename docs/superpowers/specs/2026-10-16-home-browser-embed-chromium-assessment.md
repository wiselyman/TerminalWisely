# Home 工作面浏览器 — CEF / Chromium 嵌入评估

**Date:** 2026-10-16  
**Status:** Assessment (milestone 5 — documentation only)  
**Related:** [`2026-10-16-home-work-surface-browser-full-design.md`](./2026-10-16-home-work-surface-browser-full-design.md), Task 8 upload/download capability research

## 问题

Home 左栏「网页」工作面通过 **Tauri 子 WebView**（macOS WKWebView / Windows WebView2）+ **页面内 JS 注入**（snapshot / click / fill / scroll 等）实现「模型与用户看同一页」。里程碑 1–4 已按此路线落地；里程碑 5 需判断：能力缺口是否值得 **嵌入 CEF 或捆绑 Chromium**，还是继续深化注入式 WebView。

本评估 **不改产品源码**；结论供后续路线图决策。

## 当前方案摘要

| 项 | 现状 |
|----|------|
| 引擎 | 系统 WebView（非捆绑 Chromium） |
| 操控 | Rust `browser_eval_json` → 页面内脚本；ref 来自最近一次 `home_browser_snapshot` |
| UA | 子 WebView 已 spoof 桌面 Chrome UA（缓解门户「版本过低」类 **HTTP 层** 拒绝） |
| 上传 / 下载 | Task 8：`supportsHomeBrowserUpload/Download()` 均为 **false**；工具诚实返回 `ok: false`，引导用户在左栏手动完成 |
| 反自动化 | 规格明确 **不保证** 自动过滑块/图形验证码；用户可在左栏手过 |

## 一、注入式 WebView 的能力缺口

### 1.1 文件上传（`<input type="file">`）

**缺口：** 无法从 Agent 工具把本机路径注入页面的 `FileList`。

**证据（Task 8）：**

- macOS：wry/WKWebView 仅通过交互式 `NSOpenPanel` 选文件，无稳定 API 将路径写入 file input。
- Windows：WebView2 走系统文件选择器，同样无「静默设 FileList」的公开契约。
- 产品侧未新增 Rust command；`home_browser_upload` 保持 fail-closed。

**CEF/Chromium 能否补齐：** 理论上可通过 DevTools Protocol / 定制 file-picker 回调或扩展 API 实现程序化选文件，但需 **换引擎或深绑 CDP**，不是当前 `eval` 注入能单独解决的。

**不嵌 CEF 的缓解：** 用户在左栏手选文件；模型继续 DOM 操作与 snapshot。对「表单必须上传附件」类任务，Agent 只能编排到「请用户选文件」这一步。

### 1.2 跨站与隔离（cross-site）

**缺口类型：**

| 场景 | 注入式 WebView 行为 | 缺口严重度 |
|------|---------------------|------------|
| 第三方 iframe / 登录 widget | `eval` 与 snapshot 脚本通常 **无法进入跨源 iframe**（同源策略） | 中–高（银行/OAuth 嵌 iframe 常见） |
| 跨站 cookie / IT P 分区 | WKWebView / WebView2 随系统策略；与 Chrome 配置文件、SameSite 行为 **不完全一致** | 中（偶发「Chrome 能登、工作面不能」） |
| `window.open` / 多页签 | 已处理 http(s) popup → 新 tab；非 http(s) 仍受限 | 低 |
| 127.0.0.1 / SOCKS 主机 Browser | Home local 无 SOCKS；主机 Browser 有 loopback 隧道重写 | 低（Home 与主机路径已分） |

**CEF/Chromium 能否补齐：** 完整 Chromium 仍受同源策略约束；优势在于 **CDP 可挂 frame tree、部分场景下 Target.attachToTarget**，以及与用户日常 Chrome 更接近的 cookie/存储栈（若共用 profile 或可控 profile）。代价是 **安全面与打包面** 显著扩大。

### 1.3 反自动化 / 反 bot

**缺口类型：**

| 检测面 | 注入式 WebView | 说明 |
|--------|----------------|------|
| `navigator.webdriver`、Chrome 特性指纹 | WebKit/WebView2 与 Chrome 不一致；UA  spoof **不** 等价于完整 Chrome 指纹 | 企业门户、风控页可能拒绝 |
| Headless / automation 标志 | 非 Playwright/Puppeteer，但 **程序化 eval +  rapid DOM** 仍可被行为风控识别 | 无通用「过 bot」承诺 |
| CAPTCHA / 滑块 | 规格已排除自动破解 | 用户手过 |
| TLS / JA3 / HTTP2 指纹 | 随系统 WebView 栈，不可像捆绑 Chromium 一样统一调优 | 边缘 |

**CEF/Chromium 能否补齐：** 更接近真实 Chrome，可接 CDP 输入、网络拦截、扩展等，**仍不能** 作为产品承诺解决 CAPTCHA；且反 bot  arms race 会持续消耗维护成本。

### 1.4 下载捕获

**缺口：** Tauri `WebviewBuilder::on_download` 存在，但 Home/Host 子 WebView **尚未接线**（Task 8）。这是 **WebView 栈内可做的增强**，不必先上 CEF。

**建议顺序：** 先实现 `on_download` + 路径回报，再重新评估 upload 与反 bot 是否仍阻塞主场景。

## 二、嵌入 CEF / 捆绑 Chromium 的成本

### 2.1 体积与分发

| 因素 | 量级（经验区间，随 CEF/Chromium 版本变化） |
|------|---------------------------------------------|
| 额外二进制 | 每平台约 **+80–200 MB**（压缩安装包仍显著增大） |
| 更新 | Chromium 安全发布频繁；需 **跟随 CEF 稳定通道** 或自维护补丁 |
| 与现有 Tauri 主 WebView | 主 UI 仍多为 wry；工作面再嵌 CEF → **双浏览器栈** 内存与 QA 面翻倍 |

TerminalWisely 已分发 macOS / Windows / Linux；体积与带宽对 **终端 + AI 工具** 用户仍敏感。

### 2.2 签名、公证与合规

| 平台 | 额外工作 |
|------|----------|
| **macOS** | Chromium/CEF 框架需随应用 **签名 + 公证**；Helper 进程、GPU 进程增加 notarization 失败面 |
| **Windows** | 大量 DLL/EXE 需 Authenticode；SmartScreen 对「自带 Chromium」更敏感 |
| **Linux** | 打包格式多（deb/rpm/AppImage）；依赖 glibc/NSS；无统一公证但 CI 矩阵成本上升 |

### 2.3 跨平台工程

- **构建：** CEF 预编译包按 OS/arch 拉取；Rust 侧需 `cef-rs` 或自写 FFI 层，与现有 `browser.rs`（Tauri webview）**并行或替换**。
- **QA：** 每个 OS 上 snapshot/click/upload/download/多 tab/SOCKS（若未来统一）全量回归；E2E 需能驱动 CEF 或 mock 层。
- **安全：** 自有 Chromium 面 → 更快响应 CVE，但 **团队承担升级责任**；WebView 部分安全更新随 OS。

### 2.4 与 TerminalWisely 架构的耦合

- Host Browser 依赖 SOCKS/loopback 隧道 + 多 tab 子 WebView；Home local 无 SOCKS。
- 若仅 Home 换 CEF、Host 仍用 WKWebView → **两套自动化语义**（ref/snapshot vs CDP）。
- 若全局换 CEF → 重写 `browser.rs` 边界，风险高于里程碑 1–4 增量路线。

## 三、与 Codex 桌面内置 Chromium 的对比

（对照 [`2026-10-16-home-work-surface-browser-full-design.md`](./2026-10-16-home-work-surface-browser-full-design.md) 决策摘要与公开产品形态，非逆向 Codex 私有实现。）

| 维度 | Codex 桌面（内置浏览 ≈ 应用内 Chromium） | TerminalWisely Home 工作面（当前） |
|------|-------------------------------------------|-------------------------------------|
| 引擎 | 捆绑/内嵌 **Chromium 系** 浏览面 | **系统 WebView** + JS 注入 |
| 自动化 | 接近 **CDP / 完整浏览器工具** 能力（CLI 侧另可 Playwright MCP） | `home_browser_*` + ref 快照；无 CDP |
| 与用户日常浏览器 | 独立 profile，行为像「应用内 Chrome」 | 像「嵌入式 Safari/Edge WebView2」 |
| 上传/下载/网络 | 可扩展为完整浏览器策略（视产品实现） | Upload fail-closed；Download 待 `on_download` |
| 产品定位 | 通用 Agent 工作区 | **Ops  cockpit**：SSH/K8s 第一；Home 网页是 **本机工作面** 而非通用浏览器替代品 |
| TW 与 Codex 关系 | 可选 **外部 Runtime**（Codex CLI）保留其原生浏览器/MCP 能力 | Builtin 路径强调 **同一左栏所见即所控**，避免默认依赖另开窗外浏览器 MCP |

**结论：** Codex 桌面选择 Chromium 是为 **通用 Agent + 浏览器工具** 服务；TerminalWisely 刻意 **先** 用轻量 WebView 对齐「用户与模型同一表面」，把 CEF 留作 **缺口证明后的升级选项**，与「终端优先、不重复 SSH」的产品重心一致。

## 四、建议

### 决策：**暂缓** 嵌入 CEF / 捆绑 Chromium

**理由（2026-10-16）：**

1. 里程碑 1–3 核心路径（导航、snapshot、操作、页签）已在注入式栈上闭环；缺口集中在 **upload、download 接线、iframe/风控**，其中 **download 可在 WebView 内先补**。
2. CEF 的体积、三平台签名、双栈 QA 与 CVE 跟进，与当前 **0.x 迭代节奏** 不成比例，除非有 **可量化** 的 P0 任务失败率。
3. 规格已接受「验证码手过、upload 手选」的诚实降级；与 AGENTS.md「不伪造成功」一致。
4. 用户若需完整 Chromium Agent，仍可通过 **Codex/Cursor CLI 外部 Runtime** 使用其产品级浏览器能力，TW 不重复造完整浏览器。

### 启动 CEF/Chromium 预研或实现的 **条件**（满足任一可考虑立项）

| # | 条件 | 验收信号 |
|---|------|----------|
| C1 | **`on_download` 与可行的 upload 平台钩子** 已落地后，仍有多条 **P0 客户/内部** 网页任务无法在左栏完成（含 iframe 登录、风控拒绝 WebView） | 30 天内 ≥N 次同类失败（支持工单或 telemetry 分类，**不做站点名硬编码**） |
| C2 | 产品承诺 **Builtin Home** 必须支持 **无用户手动的** 文件上传闭环（非「可选增强」） | 路线图签字 |
| C3 | 企业合同要求 **与 Chrome 一致的** TLS/指纹/cookie 行为，且 WebView+UA 不足以通过 **可复现** 的门户验收 | 书面验收用例 |
| C4 | Dedicated 工程带宽：**≥1 FTE 持续** 维护 CEF 升级 + 三平台发布 **≥2 个季度** | 编制确认 |

### 暂缓期间推荐工程顺序（仍不嵌 CEF）

1. 接线 `on_download`，将 `supportsHomeBrowserDownload()` 转为 true（若验收通过）。
2. 调研 WebView2/WKWebView **官方** 文件选择扩展点（仍 fail-closed 直到可靠）。
3. snapshot 文档化 **iframe 不可达** 边界；prompt 引导用户手操或换表面。
4. 收集 **泛化** 失败分类（upload / cross-site / bot / other），为 C1 提供数据。

## 五、非目标（本评估）

- 不在本阶段选型具体 CEF 版本或 `cef-rs` fork。
- 不承诺绕过 CAPTCHA 或特定站点风控。
- 不将「嵌 Chromium」与「省略窗外浏览器 MCP」混为一谈——后者是工具形状策略，与引擎无关。

## 六、文档与测试

- 本文件为 **规格/评估**；无产品代码变更，无自动化测试项。
- 若未来启动 CEF，须新五段计划：保住的旧行为、架构（与 `browser.rs` 关系）、设计、编码、全量 `./scripts/run-all-tests.sh`。
