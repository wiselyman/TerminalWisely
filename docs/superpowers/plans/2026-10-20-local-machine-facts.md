# 本机 facts 与 JSON 回放 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 本机运维先读结构化机器事实，shell 回放优先从 JSON 取字段；全盘磁盘索引不做。

**Architecture:** Rust `sysinfo` 汇总只读 JSON，Tauri `ai_local_machine_facts`，宿主工具 `local_machine_facts`。Sidecar 列入 local 工具表并写通用探索顺序。回放 `read` 先解 JSON。

**Tech Stack:** Rust sysinfo 0.33、Tauri invoke、TypeScript Vitest、pytest。

## 要保住的旧行为

- 未绑定项目的 Home 仍有网页 / 命令 / 文件页签。
- 网页项目回放仍走 DOM；`read` 在无 shell 输出时仍 eval 页面。
- `terminal_exec` / 批准 / Policy 不变。
- 不按软件名写死命令或能力白名单。
- Hosts / K8s / DB 工具名单不含 `local_machine_facts`。

## 架构

| 落点 | 职责 |
|------|------|
| `src-tauri/src/local_facts.rs` | sysinfo 采集 os / mounts / memory / cpu / processes / networks |
| `src-tauri/src/commands/mod.rs` | `ai_local_machine_facts` |
| `src/lib/aiEngineer/api.ts` `toolBridge.ts` `hostTools.ts` | 宿主执行 |
| `agent-sidecar/app/tools/schema.py` `tw_mcp.py` `tools_dispatch.py` `loop.py` | 工具与等待宿主 |
| `agent-sidecar/app/agent/prompts.py` `projects/loader.py` | 探索顺序 |
| `src/lib/aiEngineer/operationTaskReplay.ts` | JSON 字段读取 |

## 设计

- 绑定本机运维且说法对不上时：先 `local_machine_facts`，再用 `terminal_exec` 补 facts 没有的证据；能 JSON 就用 JSON；变更先列出将改路径再批准。
- 左栏仍是命令面。facts 结果进工具卡，不新开页。
- 全盘磁盘索引本轮不做。
