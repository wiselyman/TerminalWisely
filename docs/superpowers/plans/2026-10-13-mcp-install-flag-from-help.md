# 安装时按帮助修正启动参数 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 普通用户安装 MCP 时，缺特性由代理读该命令的 `--help` 后改它自己拉起的进程，不把进程号和猜出来的参数交给用户。

**Architecture:** 安装话术和本机系统提示各加一条通用规则。不点名某一款服务器。

**Tech Stack:** `mcpCatalog.ts` 的安装话术，`prompts.py` 的本机提示。

## Global Constraints

- 不在提示里点名某一款软件，也不改能力表。
- 密钥仍用 ask_user，不编造。

---

## 要保住的旧行为

- 安装按钮仍只把话术送进本机对话，不直接跑 npx。
- 话术仍包含登记用的 command、args 和配置路径。
- 缺少密钥时仍索取，不编造。

## 架构

| 文件 | 职责 |
|---|---|
| `src/lib/aiEngineer/mcpCatalog.ts` | 安装话术：替换同名旧参数，缺 flag 时读 `--help` |
| `agent-sidecar/app/agent/prompts.py` | 本机对话遇到同样情况时沿用这条规则 |
| `src/lib/aiEngineer/mcpCatalog.test.ts` | 中英文话术断言 |
| `agent-sidecar/tests/test_tw_mcp_tools.py` | 本机提示断言 |

## 设计

- 同名服务器的 command 和 args 以话术里的那段为准，换掉旧参数。
- 工具说缺少特性或参数时，运行该 command 的 `--help`，只用帮助里印出的参数名，加到这台服务器自己拉起的进程上。
- 另外启动的程序不是这台服务器连上的那个。不让用户对照进程号，也不请用户批准一个猜出来的参数。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：安装话术写入前先读 `--help`；已登记服务器有更新话术，保留环境变量。
- [x] **Step 2:** 看到失败后再改话术，目录行和已配置行加上更新。
- [x] **Step 3:** 这一层通过，再跑全量。
