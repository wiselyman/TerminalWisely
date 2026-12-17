# 微信 MCP 初始化与辅助功能路径 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 提问不再因为微信 MCP 的初始化被拒而整轮失败；本机提示里的「控制电脑」权限使用系统设置里的现用名称。

**Architecture:** `UserMcpClient` 按 MCP 规范发送 `clientInfo` 和 `notifications/initialized`。某个用户 MCP 起不来时跳过它，不中断聊天。macOS 权限名称从系统 `SecurityPref.loctable` 的 `ACCESSIBILITY` 读出，写进本机系统提示。

**Tech Stack:** 现有 sidecar 用户 MCP 客户端、本机系统提示。

## Global Constraints

- 不把微信写进 capabilities.yaml 或按任务特判。
- 权限名称来自这台系统的本地化表，不在提示里写死旧译名。

---

## 要保住的旧行为

- 现有假 MCP 服务器仍能 list/call。
- 用户 MCP 工具结果仍是不可信数据，参数不会变成第二条 shell。
- 非本机聊天的系统提示不提这台 Mac 的隐私面板。

## 架构

| 文件 | 职责 |
|---|---|
| `agent-sidecar/app/runtime/user_mcp.py` | 合法 initialize；连接失败返回空 |
| `agent-sidecar/app/agent/loop.py` | 跳过连不上的用户 MCP |
| `agent-sidecar/app/agent/prompts.py` | 本机提示带上系统读到的权限名称 |
| `agent-sidecar/tests/test_user_mcp.py` | initialize 参数与失败隔离 |
| `agent-sidecar/tests/test_tw_mcp_tools.py` | 本机提示引用读到的名称 |

## 设计

- 初始化参数包含 `clientInfo.name` 与 `clientInfo.version`，然后发送无 id 的 `notifications/initialized`。
- 服务器返回 JSON-RPC error 时，这一台 MCP 不加入工具列表，其余对话继续。
- 本机提示在读到名称时写明：系统设置 → 隐私与安全性里，控制电脑的那一项就用这个名称。当前系统读到的是「设备控制和数据访问」。

## 任务

### Task 1

- [x] **Step 1:** 失败测试：initialize 含 clientInfo；初始化被拒时客户端不抛到聊天；本机提示包含注入的权限名称。
- [x] **Step 2:** 看到失败后再改客户端和提示。
- [x] **Step 3:** 这一层通过，再跑全量。
