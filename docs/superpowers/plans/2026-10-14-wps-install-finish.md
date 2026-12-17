# 办公 MCP 安装要执行完 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 安装说明里的命令被直接执行。代理不再把安装脚本逐行读完，目录已经在磁盘上时不再重新克隆，装完就写入配置。

**Architecture:** 目录里的 WPS 步骤写成仓库 README 的命令。安装话术和本机系统提示各加一句通用规则：执行命令，不逐行读脚本，已有目录接着做剩下的事。不在代理循环里为某一台服务器写分支。

**Tech Stack:** `mcpCatalog.ts`、`prompts.py`、vitest、pytest。

## Global Constraints

- 不在 `prompts.py` 或 AgentLoop 里点名某一台 MCP。
- 目录步骤可以写这台服务器文档里的命令。
- `--help` 规则保留：帮助里没有的参数不要写入。

---

## 要保住的旧行为

- 安装话术仍要求写入 `user_mcp.json`，变更仍要用户批准。
- 写入启动参数前仍先看该 command 的 `--help`，帮助里没有的参数不写入。
- 更新话术仍不复述旧诊断，不从终端杀掉服务器进程。
- WPS 这一行仍登记 `node` 和 `wps-office-mcp/dist/index.js`，文档仍是该仓库。

## 架构

| 文件 | 职责 |
|---|---|
| `src/lib/aiEngineer/mcpCatalog.ts` | WPS 步骤写成 clone、npm install、npm run build、按系统执行安装脚本；安装话术禁止逐行读脚本和重复克隆 |
| `agent-sidecar/app/agent/prompts.py` | 本机提示用同一条通用规则，续跑时也生效 |

## 设计

- 用户从目录把 WPS 发到聊天后，代理克隆仓库（若已存在则跳过），在 `wps-office-mcp` 里执行 `npm install` 和 `npm run build`，再执行本系统的安装脚本，然后把 `dist/index.js` 的绝对路径写入配置。
- 它不使用 sed、head 把安装脚本分段读完。
- 装完后告诉用户完全退出 WPS 再打开。脚本本身不在聊天里展开。

## 任务

### Task 1

- [x] 失败测试：WPS 步骤含 `npm install`、`npm run build`、`auto-install-mac.sh`，并写明不要逐行读脚本、目录已在就不克隆。安装话术和本机提示含同一规则。
- [x] 看到失败后改目录步骤、安装话术和本机提示。
- [x] 更新 `docs/TEST_MATRIX.md` 对应句。
- [x] `./scripts/run-all-tests.sh` 通过。
