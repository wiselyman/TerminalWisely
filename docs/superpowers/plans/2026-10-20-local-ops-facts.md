# 本机运维 facts 与 JSON 回放 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 本机运维先读结构化机器事实，shell 回放按 JSON 字段取值；全盘磁盘索引本轮不做。

**Architecture:** Rust `sysinfo` 汇总只读 JSON，经宿主工具 `local_machine_facts` 交给 sidecar。回放 `read` 优先解析 stdout JSON。`local_ops` 提示规定探索顺序。不绑定第三方软件名。

**Tech Stack:** Rust sysinfo 0.33、Tauri invoke、TypeScript Vitest、Python pytest。

## 要保住的旧行为

- 未绑定 Home 的 local 工具仍含 `terminal_exec`、网页工具、`home_show_file`。
- 网页任务 DOM 回放不变。
- 已确认 shell 任务仍可回放；纯文本 stdout 仍按行匹配字段。
- 不把 Hosts/K8s/DB 并进 Home。不为 `du`/`dust`/`osquery` 写白名单。

## 架构

| 落点 | 职责 |
|------|------|
| `src-tauri/src/local_facts.rs` | 用 sysinfo 采 OS、挂载、内存、CPU、进程、网卡 |
| `commands::ai_local_machine_facts` | Tauri 命令 |
| `src/lib/aiEngineer/api.ts` / `toolBridge.ts` / `hostTools.ts` | 宿主执行 |
| `agent-sidecar` schema / tw_mcp / loop / prompts / loader | 工具、提示、探索顺序 |
| `operationTaskReplay.ts` | JSON `read` |

## 设计

- 绑定本机运维且说法对不上时：先 `local_machine_facts`，再用 `terminal_exec` 补缺口；优先 JSON 输出；变更先列出将改路径再批准。
- 左栏仍是命令面。facts 结果出现在聊天工具卡，不新开页签。
- 全盘索引不实现。

### Task 1: JSON 回放 read

- [ ] 失败测试：JSON stdout 按字段/点路径取值；非 JSON 退回文本行
- [ ] 实现 `reportFromShellOutput`
- [ ] 测绿

### Task 2: Rust facts 形状

- [ ] `collect_local_machine_facts` 返回含 os/mounts/memory/cpu/processes/networks 的结构
- [ ] `cargo test --lib local_facts`

### Task 3: 宿主工具接线

- [ ] `isHostExecutedTool("local_machine_facts")`
- [ ] sidecar 列入 local 工具表；host await
- [ ] e2e mock

### Task 4: 探索提示

- [ ] SYSTEM_PROMPT_LOCAL 与 local_ops 工程段：facts → 补证据 → JSON → dry-run
- [ ] pytest

### Task 5: 矩阵

- [ ] `docs/TEST_MATRIX.md` 注明 facts + JSON read；磁盘索引未做
