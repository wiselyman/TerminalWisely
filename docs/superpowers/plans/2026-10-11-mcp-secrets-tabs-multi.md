# MCP 密钥收起、页签和多台服务器 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 目录里的密钥默认收起；已配置页是字段和列表；选中页签有一条强调边；手动配置可以添加多台服务器。

**Architecture:** 仍是 `McpCatalogDialog` 的三个页签。密钥展开状态留在对话框里。服务器列表来自同一份 `user_mcp.json`，手动保存按名称合并，不覆盖其它条目。选中页签沿用 `.k8s-detail-tabs button.active`，强调边用已有 `--tw-accent-emphasis`。

**Tech Stack:** 现有 Modal、`k8s-detail-tabs`、`empty-state`、`connection-form`、14px `ChevronDown`。

## Global Constraints

- 不新写一套页签，不新开颜色 token。
- 选中文字保持 `--tw-fg`，不用白字。
- 安装仍把说明发到 Home 聊天，不从按钮直接跑安装命令。
- 只改 en 与 zh-CN。

---

## 要保住的旧行为

- 打开 MCP 仍先停在「本机已配置」，目录和手动表单不一起出现。
- 目录只列当前系统，安装按钮仍把说明发到 Home 聊天。
- 手动保存按名称合并进同一份 `user_mcp.json`，不同名称互不覆盖。
- 设置对话框仍没有 MCP、下载目录和检查更新。

## 架构

| 文件 | 职责 |
|---|---|
| `src/components/McpCatalogDialog.tsx` | 密钥默认收起；已配置页用标签和列表；手动页列出已有服务器并再添加一台 |
| `src/App.css` | 选中页签强调边；标题行放下尖括号；展开的密钥占满一行 |
| `src/i18n/locales/zh-CN/shell.json`、`en/shell.json` | 短标签，去掉说明段落 |
| `src/lib/chromeContract.test.ts`、`e2e/app-shell.spec.ts` | 收起、短文案、强调边、多台入口 |

## 设计

- 需要密钥的目录行，标题左侧是向下的尖括号。默认不画出密钥输入框。点开后尖括号转向上，输入框排在该行下面，与安装按钮分开。
- 「本机已配置」是两块：配置文件（路径框）、服务器（列表或「无」）。没有说明段落。
- 选中页签文字仍是 `--tw-fg`，边框改为 `--tw-accent-emphasis`。
- 「手动配置」上面是已有服务器列表，下面是「再添加一台」表单。保存后留在这一页，表单清空，新的一台出现在列表里。

## 任务

### Task 1: 收起密钥、短页面、明显页签、多台

**Files:**
- Modify: `src/lib/chromeContract.test.ts`
- Modify: `e2e/app-shell.spec.ts`
- Modify: `src/components/McpCatalogDialog.tsx`
- Modify: `src/App.css`
- Modify: `src/i18n/locales/zh-CN/shell.json`
- Modify: `src/i18n/locales/en/shell.json`
- Modify: `docs/TEST_MATRIX.md`

- [x] **Step 1:** 失败测试：密钥开关和 `ChevronDown` 在源码里；已配置页不用说明段落；选中页签边框是 `--tw-accent-emphasis`；手动页有服务器列表和「再添加一台」。
- [x] **Step 2:** 看到失败后再改对话框、样式和文案。
- [x] **Step 3:** 这一层测试通过，再跑全量。
