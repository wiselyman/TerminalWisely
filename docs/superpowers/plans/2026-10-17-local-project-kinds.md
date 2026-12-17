# 本地项目类型 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home 项目支持 `web` / `local_ops` / `files` 三种类型；存量网页项目迁移为 `web`；运维与文件区有对应卡片、工作面与可确认回放的任务步骤。

**Architecture:** `kind` 落在 `OperationProject` 与 sidecar 工程 dict。前端按 kind 校验卡片、选择左栏工作面。任务步骤扩展 `shell` / `show_file`；宿主 `operation_task_run` 按步骤分发到 `terminal_exec` / `home_show_file` / 既有网页回放。匹配与确认流程复用现有 `operation_task_*`。

**Tech Stack:** TypeScript (Vitest)、React、Zustand、Python pytest、Playwright e2e、既有 Modal / connection-form / `--tw-*`。

---

## 要保住的旧行为

- 未绑定 Home：仍可切换网页 / 命令 / 文件页签；`e2e/app-shell.spec.ts`、`e2e/home-work-browser.spec.ts` 仍通过。
- 已有网页项目（无 `kind`）：加载后视为 `web`；仍要系统地址；绑定后左栏只有网页、无页签行、地址来自 `entryUrl`。
- 网页确认任务仍走 DOM 回放；`operation_task_run` / propose / compose 行为不变。
- 远端 Hosts / K8s / DB 不进 Home 项目类型。
- 不按软件名写死运维命令。

## 架构

| 落点 | 职责 |
|------|------|
| `src/lib/aiEngineer/operationProject.ts` | `OperationProjectKind`、`normalizeProjectKind`、`projectCardReady(kind)`、`homeWorkSurfaces(bound, kind)`、shell/show_file 步骤与 `stepsRunnable` |
| `src/stores/operationProjectStore.ts` | 持久化迁移缺省 `kind:"web"`；`rootPath`；`emptyProject(kind)` |
| `src/components/aiEngineer/OperationProjectDialog.tsx` | 新建先选类型；按 kind 显示系统地址 / 根目录 |
| `src/components/home/HomeWorkspace.tsx` | 绑定后按 kind 挂载 web/command/file |
| `src/lib/aiEngineer/operationTaskReplay.ts` + `toolBridge.ts` | shell / show_file 回放 |
| `agent-sidecar/app/projects/loader.py` | 同构步骤可执行判定；提示带 kind |
| i18n + `docs/TEST_MATRIX.md` | 文案与矩阵行 |

## 设计

- 新建项目：类型三选一（网页系统 / 本机运维 / 本机文件区），复用 Modal + connection-form。
- 网页：名称 + 系统地址 + 登录说明。
- 本机运维：仅名称（可选登录式说明字段可复用为备注，不强制）。
- 本机文件区：名称 + 根目录路径。
- 侧栏项目行可显示类型短标签。
- 绑定运维 → 左栏命令面；绑定文件区 → 左栏文件面；无多余页签。
- 确认任务后下次说法命中即回放（与网页相同）。

### Task 1: 锁定 kind 与卡片 / 工作面纯函数

**Files:**
- Modify: `src/lib/aiEngineer/operationProject.ts`
- Modify: `src/lib/aiEngineer/operationProject.test.ts`

- [ ] **Step 1: 写会失败的测试** — `normalizeProjectKind` 缺省为 web；`projectCardReady` 按 kind；`homeWorkSurfaces(true, "local_ops")` → `["command"]`；`files` → `["file"]`；shell / show_file 任务可 `taskRunnable`。
- [ ] **Step 2: 跑测见红**
- [ ] **Step 3: 最少实现通过**
- [ ] **Step 4: 跑测见绿**

### Task 2: Store 迁移与对话框

**Files:**
- Modify: `src/stores/operationProjectStore.ts`
- Modify: `src/stores/operationProjectStore.test.ts`
- Modify: `src/components/aiEngineer/OperationProjectDialog.tsx`
- Modify: i18n zh-CN/en `tools.json`
- Modify: `e2e/operation-project.spec.ts`（选网页类型再填地址）

- [ ] **Step 1: 测试加载无 kind 的项目得到 `kind:"web"`**
- [ ] **Step 2: 对话框按 kind 显字段；保存校验**
- [ ] **Step 3: e2e 选 web 再填入口**

### Task 3: Home 工作面按 kind

**Files:**
- Modify: `src/components/home/HomeWorkspace.tsx`
- Modify: `src/lib/aiEngineer/operationProject.test.ts`（若需）

- [ ] **Step 1: 绑定 local_ops 只挂 command；files 只挂 file；web 保持现逻辑**

### Task 4: Shell / show_file 回放

**Files:**
- Modify: `src/lib/aiEngineer/operationTaskReplay.ts` (+ test)
- Modify: `src/lib/aiEngineer/toolBridge.ts`
- Modify: `agent-sidecar/app/projects/loader.py`
- Modify: `agent-sidecar/tests/test_operation_project.py`

- [ ] **Step 1: 回放 IO 增加 `shell` / `showFile`；wait/read 可对累计 stdout**
- [ ] **Step 2: toolBridge 分发**
- [ ] **Step 3: sidecar `_steps_runnable` 接受 shell 路径与 show_file 路径**

### Task 5: 收口

- [ ] **Step 1: 更新 `docs/TEST_MATRIX.md`**
- [ ] **Step 2: `node scripts/check-no-agent-hardcoding.mjs` + `./scripts/run-all-tests.sh`**

## 本次不做

- 桌面应用项目类型
- Hosts/K8s/DB 并入 Home
- 运维场景硬编码命令
