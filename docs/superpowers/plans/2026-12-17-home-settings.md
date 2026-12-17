# Home 设置页

**Goal:** Home 主机目录页加一个设置入口，打开一个带页签的对话框：常规（下载目录、版本/更新）、模型（现有 AI 模型配置）、Agent（检测 Cursor / Codex / Claude CLI，可为每个指定安装目录）。

## 要保住的旧行为

- 菜单事件 `tw://menu-open-settings` 与 `LocalFsPanel` 里的设置按钮仍打开设置；e2e `openSettings()` 仍看到含「Version 0.0.0」的对话框。
- 下载目录：选择文件夹 / 用系统默认仍写入 `tw.localFs.downloadDir`，toast 文案不变。
- 检查更新按钮行为不变。
- AI 面板自己的模型选择器与设置浮层仍可用。
- 打开设置本身不启动 AI sidecar、不探测 agent；只有进入 Agent 页签才探测。
- Home 主机卡片、New host、New group 不变。

## 架构

- 入口：`HomeHostDirectory` 工具栏加齿轮按钮（`onOpenSettings`），`App.tsx` 接 `openAppSettings()`。
- 对话框：`AppSettingsDialog` 仍是唯一对话框（`Modal`，`wide`）。内容拆到 `src/components/settings/`：`GeneralSettingsTab`、`ModelSettingsTab`、`AgentSettingsTab`。页签状态 `settingsTab` 放 `downloadSettingsStore`。
- 模型：把 `AiEngineerSettings` 主体抽成 `AiModelProfilesEditor`，AI 浮层与设置页签共用；数据通道不变。
- Agent：`AgentSettingsTab` 用 `ensureSidecar` + `probeRuntime`（可带 `dir`）；状态映射复用 `externalRuntimeStatusKind`。
- 持久化：Rust `AiSettingsView/Update` 增加 `agent_bin_dirs`（cursor/codex/claude 可选路径），前端 `api.ts` 与 `tauriCoreMock.ts` 同步。
- Sidecar：`/v1/runtime/probe` 增加可选 `dir`；`resolve_*_cli` 先在覆盖目录里找 CLI 可执行文件，再走原有搜索。只是通用路径查找，不写软件白名单。

## 设计

- 点击路径：Home → 工具栏齿轮 → 设置对话框，三个次级页签：常规 / 模型 / Agent。沿用现有 `Modal`、`modal-wide`、`--tw-*`，动作在右下角。
- 常规：原有「关于」「下载目录」。
- 模型：配置列表（使用 / 编辑 / 删除 / 新建），文案同 AI 浮层。
- Agent：每个 agent 一行；检测中显示「检测中…」；就绪 / 未安装 / 需登录沿用 `aiEngineer.runtime.*` 文案；显示检测到的路径；「安装目录」有选择文件夹与清除；改完重新检测。检测失败一行错误加重试，不影响其他页签。

## 测试

- 入口：Home 齿轮 e2e + chrome 断言。
- 页签：Vitest + `modalChrome.test.ts`。
- 模型：沿用 AI 设置 e2e，新增模型页签 e2e。
- Agent 后端：Rust `agent_bin_dirs` 单测、sidecar pytest（覆盖目录优先、坏目录回退）。
- Agent 前端：Vitest 状态映射与保存载荷、e2e mock 探测。
- 完成前 `./scripts/run-all-tests.sh` 与硬编码禁检通过。真机 CLI 与原生选目录不在自动化里。
