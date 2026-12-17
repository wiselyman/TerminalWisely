# Home 有工作面时不向模型暴露另开浏览器的 MCP 工具

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 本机已列出 `home_browser_navigate` 时，组装工具表不再把「另开浏览器窗操控网页」的用户 MCP 工具交给模型；打开/检索走左栏工作面。

**Architecture:** 在 `user_mcp.py` 用工具**短名形状**识别页面自动化工具（不点名具体 MCP 产品）；`loop._user_mcp_openai_tools` 在 local + home 浏览器工具存在时过滤；调用路径遇漏网同样拒绝并提示用 `home_browser_navigate`。

**Tech Stack:** sidecar `user_mcp.py` / `loop.py`、pytest。

## Global Constraints

- 不点名 chrome-webmcp / Playwright / 某浏览器品牌做黑名单。
- 非浏览器类用户 MCP（文档、IM 等）仍照常列出。
- 无 `home_browser_navigate` 时行为与现在一致。

---

## 要保住的旧行为

- `terminal_exec` / `web_*` / `ask_user` / `home_browser_navigate` / `home_show_file` 仍在 local 工具表。
- 未装 Home 网页工具时，用户 MCP 浏览器工具仍可用。
- 主机 SSH 会话工具表不受影响。

## 架构

| 文件 | 职责 |
|------|------|
| `agent-sidecar/app/runtime/user_mcp.py` | `is_separate_browser_automation_tool`；过滤 listed |
| `agent-sidecar/app/agent/loop.py` | local 且有 home 网页工具时应用过滤；调用时二次拒绝 |
| 测试 | pytest：有 home 工具时 navigate_page 等不进 schema；无 home 时仍进 |

## 设计

- 成功：问「打开百度并检索…」时模型只能选 `home_browser_navigate`（URL 可带 query）；左栏网页出现该 URL。
- 失败：若仍调页面自动化 MCP，工具结果明确要求改用工作面。

## 任务

### Task 1

- [x] 失败测试：home 浏览器工具在表内时，用户 MCP 的 `navigate_page` / `take_snapshot` / `fill` 等不出现在 schemas。
- [x] 实现过滤 + 调用拒绝。
- [x] 全量测试。
