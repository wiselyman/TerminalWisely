# 网页执行中聊天不消失 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 绑定网页工程后，登录或站内路由执行过程中右栏聊天不得变成空的「新对话」；地址栏跟上 SPA 路径时不得整页再打开，snapshot 仍能看到收起的侧栏入口。

**Architecture:** 聊天是否属于网页工程看整段是否出现过网页工具，不看最后一条是不是本机探测。同一会话的 native ensure 不得用过期 bucket 盖掉 live tab。Home 只在需要换文档时 `navigate`。

**Tech Stack:** Vitest `operationProject` / `aiEngineerProjectChat` / `homeNativeBrowser` / `browserTabs`；现有 Home 壳。

## Global Constraints

- 不点名具体菜单、字段、站点路径。
- 不为单个页面写 snapshot 或聊天分支。
- 新界面不另做壳。

---

## 要保住的旧行为

- 运维项目面板仍不显示网页工具记录。
- 绑定网页工程打开时仍用新建时填的系统地址。
- 地址栏有系统地址时仍只读。
- snapshot 仍把左/顶栏控件排在前面，并用 title / 藏起的文字命名。
- 未绑定 Home 在地址栏提交时仍打开用户写下的地址（含同站另一条路径）。

## 架构

| 文件 | 职责 |
|------|------|
| `operationProject.ts` `transcriptWorkSurface` | 出现过网页工具则整段是 web，后面的本机探测不改类 |
| `aiEngineerStore.ts` `bindLocalContext` | 同一 scope 正在跑时不把 live 消息换成空线程 |
| `homeNativeBrowser.ts` | 同站 SPA 路径变化不 `navigate` |
| `browserTabs.ts` / `browserStore.ts` | 已在该 session 上时 ensure 不从过期 bucket 盖 live tab |
| `HomeWorkspace.tsx` | 用上述规则决定要不要 native navigate；地址栏提交仍显式打开 |

## 设计

用户在网页工程里让 Agent 登录并打开应用里的一页。执行中途右栏仍是当前这条对话（标题不是空的「新对话」，欢迎句不出现）。地址栏可以变成站内下一页，左栏网页不整页重载。Agent 再 snapshot 时，收起的左侧入口仍在树前面。切到运维项目时，这条网页对话仍不出现在运维面板。

---

## 任务

### Task 1: 网页对话夹本机探测仍算网页聊天

- [x] 测试：`home_browser_*` 之后再 `local_machine_facts`，`transcriptWorkSurface` 仍是 web；网页项目 filter 保留；运维项目仍滤掉。
- [x] 测试：busy 时对同一网页项目 `bindLocalContext`，messages 仍在。
- [x] 实现最少改动。
- [x] 这一层测试通过。

### Task 2: 同站 SPA 不整页再打开

- [x] 测试：同 origin 路径/hash 变化不需要 native navigate；空页或换 origin 需要。
- [x] 测试：同一 session 的 ensure 复用 live，不从 bucket 盖 tab。
- [x] Home 工作面按该规则 navigate；未绑定地址栏提交仍打开写下的地址。
- [x] 这一层测试通过。

### Task 3: 矩阵与全量

- [x] 更新 `docs/TEST_MATRIX.md` Home 本机聊天行。
- [x] `./scripts/run-all-tests.sh` 通过。
