# 保存任务步骤协议修复 Implementation Plan

按 writing-plans / executing-plans 在 main 内联执行，不联合审查，不提交推送。

## 要保住的旧行为
- 有效 proposal 仍返回未确认草稿，只有用户确认才持久化。
- canonical open URL、fill、click、wait、read、shell、show_file 与既有别名继续可用。
- 不推测 URL、不存密码、不为现场菜单或站点写特判。
- 无效步骤不能被静默丢弃后保存残缺任务。

## 架构
- `agent-sidecar/app/tools/schema.py`：定义 steps.items 的 op 与各操作字段，模型可见 canonical 协议。
- `agent-sidecar/app/projects/loader.py`：兼容结构化 action/target 和 label=操作,target=标签；按页面标签打开的动作规范化为 click，URL open 仍需显式 URL 字段。
- `agent-sidecar/app/agent/loop.py`：区分缺少 phrase/steps 与具体无效步骤，返回索引及正确步骤格式；不部分接受。
- `agent-sidecar/tests/test_operation_project.py`：日志同结构通用夹具、协议说明、无效混合步骤；不改大型 loop 的其他行为。

## 设计
仍用现有聊天记录下方、输入框上方的「确认这条任务 / 先不保存」条，无新增 UI 壳和文案。有效草稿经既有事件进入确认条；工具参数错误在已有失败工具卡里给出可修正字段。成功不自动确认。

## Tasks
- [x] 写日志形态回归：action/open/target 页面标签与 label/open/target 均产生完整三步骤未确认草稿；旧实现失败。
- [x] 写 schema 回归：step op enum 和字段说明可见；混合有效无效步骤必须返回 invalid_step_indices；旧实现失败。
- [x] 最少实现并通过 sidecar 层测试，既有前端 proposal 确认/持久化测试通过。
- [x] 硬编码禁检、全量 `./scripts/run-all-tests.sh`、既有保存确认 Playwright 路径；更新 TEST_MATRIX/HANDOFF。

## UI 验证补充
在专用 `e2eBootstrap.ts` / `e2e/tw-e2e.ts` 增加 proposal 输入夹具（仅 E2E 模式），用本轮后端输出的完整规范步骤验证确认条出现、点确认落盘、刷新后技能保留。产品 UI 与流协议不修改。

## 验证中发现的测试准备问题
新增 E2E 已通过确认条显示与确认落盘断言，但 reload 时 beforeEach 注入脚本每次导航都 removeItem 工程存储，导致恢复断言失败。修正专用测试准备脚本为每个隔离会话首次加载时清理。未为此改产品持久化。

## 最终结果
- 日志同结构两种参数、混合无效步骤、缺少目标、schema 缺说明的回归均已观察 RED→GREEN；相关 sidecar 33 项通过。
- 最终 `E2E_PREVIEW_PORT=1427 E2E_SIDECAR_PORT=8767 ./scripts/run-all-tests.sh` 返回 0，输出 `All automated tests PASSED.`：Vitest 722 passed，Rust 173 passed / 4 ignored，pytest 570 passed / 3 skipped，Playwright 98 passed。新增确认条→点击保存→刷新恢复完整步骤用例通过；SSH/K8s 脚本及跨架构检查通过。
- 硬编码禁检 PASS；git diff --check 通过。未提交、未推送。
- 自查按仓库要求独立完成，未派发审查。修复版真实模型在原 WKWebView 再次提交尚未验证；现有进程需要完全退出再打开才能加载 sidecar 改动。没有自动保存或改写用户的工程。
