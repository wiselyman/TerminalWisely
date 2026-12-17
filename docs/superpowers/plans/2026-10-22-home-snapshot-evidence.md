# Home snapshot 与聊天可见性取证 Implementation Plan

> 按 writing-plans / executing-plans 在当前 main 内联执行；遵循仓库规则，不联合审查，不提交、不推送。

**Goal:** 对齐真机缺失导航入口和聊天消失现象，先建立可复现证据，只修测试已证实的问题。
**Architecture:** DOM 脚本保留 tree/ref 接口；语义导航区域不依赖屏幕坐标和图标大小。聊天先回放磁盘实际消息形态，区分数据缺失和过滤为空。
**Tech Stack:** TypeScript、Vitest/jsdom、Playwright、Tauri、Python sidecar。
**Spec:** docs/HANDOFF.md。

## 要保住的旧行为
- 隐藏控件不能获得可点击 ref；可见控件的隐藏文字仍可作为名字。
- 页面按钮、输入和原来的 title/aria-label 名称继续出现在 snapshot。
- 不同工程聊天隔离；网页操作后调用本机信息工具不隐藏已有网页聊天。
- 现有工程页签、聊天框、技能确认条位置保持原样。

## 架构
- `src/lib/aiEngineer/homeBrowserDom.ts`：补齐标准 aria-labelledby 名称解析；语义导航内可交互节点收集不受 left/top 与 16–88px 阈值限制。仅改注入脚本，不扩展大型 toolBridge。
- `src/lib/aiEngineer/homeBrowserDom.snapshot.test.ts`：可复现 DOM，包括带隐藏标签的宽导航项、偏移的导航栏、ARIA 引用名称、隐藏入口。
- `src/lib/aiEngineer/operationProject.test.ts` / store 测试：核对真机磁盘记录对应的工具序列。没有重现的聊天原因不猜补丁。
- `docs/TEST_MATRIX.md` 和本文记录证据与验证限制；不将具体站点、菜单或字段写入产品逻辑。

## 设计
- 点击路径：打开绑定网页工程 → 从应用导航选目标页 → 聊天持续显示原对话。
- 沿用 Home 左网页 + 右聊天壳，Modal/connection-form 无改动，不增加界面和文案。
- snapshot 成功仍返回 `ok/tree/url/title/refs`，失败仍返回 `ok:false/error`；等待、运行中与错误沿用已有聊天工具状态。

## 取证记录
- 已读本机 `sessions/local` 最近运行：snapshot stdout 带截断标记，缺少用户要的入口，不能由自动化全绿推断真机正常。
- 本机 ui-chat.sqlite3 中该 web 工程仍有 12 条消息，包括 operation_task_run、snapshot、get_url、hover。未证实真实清空。
- 当前可运行两个开发二进制，不能把旧运行的快照直接视为当前脚本输出。
- 本机应用未被可用 CUA app inventory 识别，暂无法直接读取该 WKWebView 实时 DOM/store；这限制真机闭环。

## Review Focus
- 导航栏距左边超过固定阈值，控件仍应出现。
- 导航项宽于图标，名字在隐藏后代，仍应出现。
- aria-labelledby 指向多个节点，名称按 ID 顺序合并。
- 隐藏的导航入口不暴露 ref。
- 真机消息工具序列经过 panel 过滤仍有消息，不能凭猜测更改聊天持久化。

### Task 1: DOM 回归与最少修复
- [x] 写上述 DOM 失败测试，运行 `npm test -- --run src/lib/aiEngineer/homeBrowserDom.snapshot.test.ts`，观察入口/名称缺失断言失败。
- [x] 仅补标准 ARIA 名称与语义导航交互发现，以及 CSS pointer 起始节点（不复制所有继承 pointer 的后代）；不点击无交互语义的任意数据属性节点。
- [x] 同层测试通过，并验证 snapshot 的 ref 真正指向可点击节点。

### Task 2: 聊天证据与回归
- [x] 用真机 12 条消息的工具序列（去掉业务内容）检验当前过滤及工程绑定，失败再修；若通过记录未重现，不改持久化。
- [x] 更新 TEST_MATRIX 和本计划的结果。

### Task 3: 验证
- [x] `node scripts/check-no-agent-hardcoding.mjs` PASS。
- [x] `./scripts/run-all-tests.sh` 必须看见本次结果；运行既有 Home/操作工程 Playwright 路径。
- [x] 明确报告真机尚未走通的路径，不宣称技能已修好。

## 取证补充：站点实际布局资源
只读读取真机日志里已出现站点的 HTML 和 MainLayout 资源（临时文件不进仓库）。布局使用普通 div/span，展开控制是带 cursor:pointer 的 span，内部标题隐藏，子菜单默认 display:none，事件由祖先代理。它没有 nav/role= navigation。故只识别语义 nav 不够；Task 1 追加普通 div/span 折叠菜单 fixture，按 CSS 交互边界发现可点击节点，点击后重新 snapshot 才暴露子菜单。产品不读取任何站点特定属性/类名。

## 执行结果
- DOM 两条初始回归分别失败：ARIA 名字误取整页文字；宽导航项完全缺失。最少实现后通过。
- 站点结构夹具追加失败：普通 span 展开入口不在 snapshot。加入 CSS pointer 起始节点发现后通过，点击 ref 可展开目的页。
- 用真实消息工具序列回归过滤通过，现有 store 工程绑定 9 项通过。聊天未找到新的失败测试，保持产品代码不动。
- 增加 `e2e/home-browser-dom.spec.ts`，在真实 Chromium 布局下验证宽/偏移普通菜单、pointer 继承不重复、ref 代理点击及 ARIA 标签。

## 本次最终验证

`E2E_PREVIEW_PORT=1427 E2E_SIDECAR_PORT=8767 ./scripts/run-all-tests.sh` 返回 0，最后输出 `All automated tests PASSED.`。Vitest 135 文件 / 722 项；Rust 173 passed / 4 ignored；pytest 564 passed / 3 skipped；Playwright 97 passed，含新增 DOM 用例及既有 Home、工程切换与技能条路径。SSH/K8s 脚本返回通过，跨架构检查 2 targets 通过。硬编码禁检 PASS，`git diff --check` 通过。

注意：自动化返回通过并不证明现场 SPA 已走通。E2E 日志显示启动的测试 sidecar 随后收到 SIGTERM，浏览器用例仍通过，因此尤其不能据此声称真实模型到 sidecar 到 WKWebView 的链路已验证。当前开发 Vite :1420 已恢复。

自查：没有改站点特定逻辑，没有更改聊天持久化，没有提交/推送。未做独立审查，遵循仓库明确要求。现场聊天消失原因和原 WKWebView 全链路仍未解决，下一轮需继续现场取证。
