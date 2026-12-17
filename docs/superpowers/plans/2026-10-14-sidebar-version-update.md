# 侧栏左下角版本与 Update Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 侧栏展开时，左下角一直显示当前版本；有可用更新时，版本右边出现文字按钮 Update / 更新，点击仍打开现有更新对话框。

**Architecture:** 版本沿用 `getAppVersion()`。按钮仍是 `UpdateAvailableBadge`，只在 `pending` 存在时挂上，点击 `openDialog()`。样式改成现有强调色的文字胶囊，不再用圆形下载图标。

**Tech Stack:** `ConnectionPanel.tsx`、`UpdateAvailableBadge.tsx`、`App.css`、`shell.json`、`chromeContract.test.ts`、Playwright `app-shell`。

## Global Constraints

- 颜色只用已有 `--tw-*`。不新开 token，不写新的内联色。
- 设置里的「版本」和「检查更新」保持原样。
- 不点名某一款外部编辑器。

---

## 要保住的旧行为

- 打开设置，关于一节仍显示「版本 / Version」加当前版本，仍有「检查更新 / Check for updates」。
- 没有可用更新时，侧栏不出现 Update 按钮。静默检查失败不打开对话框。
- Kubernetes 侧栏里 kubectl、helm 两个图标仍在，点缺失或可更新的图标仍会安装或更新该工具。
- 侧栏收起时，有可用更新仍在左下角浮出一个按钮，点击打开同一个更新对话框。

## 架构

| 文件 | 职责 |
|---|---|
| `src/components/ConnectionPanel.tsx` | 展开的侧栏底部始终放出版本；更新按钮紧挨版本 |
| `src/components/UpdateAvailableBadge.tsx` | 有 `pending` 时显示文字按钮并打开对话框 |
| `src/App.css` | 版本用次级字色和密文字号；按钮用已有强调色 |
| `src/i18n/locales/en/shell.json`、`zh-CN/shell.json` | 按钮文案 Update / 更新 |

## 设计

复用现有侧栏 `.sidebar-footer`，不新做一条状态栏。

- 展开时，页脚在侧栏最底部。左边是版本号（如 `0.0.6`），字色 `--tw-fg-muted`，字号 `--tw-font-dense`。
- 有更新时，版本右边是一颗胶囊按钮，文案英文 Update、中文 更新。底色 `--tw-accent-emphasis`，字是白色，和现有主按钮一致。点击打开已有的「发现新版本」对话框。
- 同一页脚的右侧仍放 kubectl / helm 图标，只在 Kubernetes 视图出现。
- 侧栏收起时不显示版本号。有更新时，左下角浮动的仍是这颗 Update 按钮。

## 任务

### Task 1

- [x] 失败测试：`chromeContract` 要求页脚有 `sidebar-app-version`，更新按钮文案是 `sidebarUpdate`，样式用 `--tw-accent-emphasis` 和 `--tw-fg-muted`，不再是 28px 圆形下载图标。Playwright 要求侧栏版本号可见，且没有更新时没有 `sidebar-update`。
- [x] 看到失败后再改页脚、按钮和文案。
- [x] 更新 `docs/TEST_MATRIX.md` 的「应用设置 / 更新检查」行。
- [x] `./scripts/run-all-tests.sh` 通过。
