# WebMCP 启动参数 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 目录里的 Chrome WebMCP 让 `chrome-devtools-mcp` 自己拉起的 Chrome 带上 WebMCP 特性。

**Architecture:** 只改目录登记参数。当前包的帮助写明：`--categoryExperimentalWebmcp` 打开桥接工具，Chrome 150+ 还要 `--chrome-arg=--enable-features=WebMCP`。没有 `--browser-args`，也没有旧的 `--experimental-webmcp`。

**Tech Stack:** `src/lib/aiEngineer/mcpCatalog.ts`

## Global Constraints

- 不在 Agent 提示或能力表里点名这一条。
- 安装按钮仍只把步骤送进本机对话，不在按钮里跑 npx。

---

## 要保住的旧行为

- 这一行仍是 Chrome 官方 `chrome-devtools-mcp`，文档仍是 `https://developer.chrome.com/docs/ai/webmcp`。
- 登记命令仍是 `npx`，服务器名仍是 `chrome-webmcp`。
- 其他系统的目录行不变。

## 架构

| 文件 | 职责 |
|---|---|
| `src/lib/aiEngineer/mcpCatalog.ts` | 登记参数与安装步骤 |
| `src/lib/aiEngineer/mcpCatalog.test.ts` | 参数断言 |

## 设计

- 参数为：`-y`、`chrome-devtools-mcp@latest`、`--categoryExperimentalWebmcp`、`--chrome-arg=--enable-features=WebMCP`。
- 安装步骤写明需要 Chrome 150 或更新，并且特性加在 MCP 拉起的那个 Chrome 上。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：参数含 `--categoryExperimentalWebmcp` 与 `--chrome-arg=--enable-features=WebMCP`，不含 `--experimental-webmcp`。
- [x] **Step 2:** 看到失败后再改目录。
- [x] **Step 3:** 这一层通过，再跑全量。
