# 最大化应用控件：页签式标题块

**Goal:** 应用窗口最大化后被提升到主标题栏时，它自己的 最小化/还原/关闭 紧挨系统的三个按钮（Windows/Linux）很违和。改成标题栏左侧的标题块：`[图标] 标题 [还原] [×]`，最大化时不再显示应用自己的最小化，最右侧只留系统按钮。

## 原因

`DesktopAppWindow` 最大化时把整个 header portal 到主标题栏槽位（`chrome-maximized-app-controls`）。header 末尾的 `desktop-app-window-actions`（最小化、还原、关闭）落在主题/语言切换和 `WindowControls` 之前，于是两组相似按钮并排。macOS 系统按钮在左侧，不冲突。

## 要保住的旧行为

- 未最大化与吸附窗口保留窗内 header 的 最小化/最大化/关闭，test id 不变。
- 最大化标题栏里 `*-maximize`（还原）与 `*-close` 保持 test id，仍在 `desktop-maximized-app-controls` 内；行为不变：还原、还原按钮悬停出吸附布局菜单、关闭前走 `onCloseRequest`。
- 标题栏仍可拖动；标题块里的按钮是 no-drag。
- `headerStart`、`headerLeadingActions`、`headerTabs`、`headerActions` 仍显示。
- Dock 的还原/最小化路径与最大化铺满窗口不变。

## 架构

- 只改 `src/components/desktop/DesktopAppWindow.tsx`：最大化分支顺序为 图标、标题、标题块按钮（还原含吸附锚点、关闭）、headerStart、headerLeadingActions、headerTabs、spacer、centerTitle、headerActions。最大化时不渲染最小化与尾部按钮组。非最大化 header 不变。三组按钮抽成文件内小渲染函数供两个分支共用。
- CSS 在 `src/App.css` 的 `.app-shell.desktop-app-chrome-mode .chrome-maximized-app-controls` 下加 `.desktop-app-window-chip-actions`，只用现有 `--tw-*`。
- 不改 store、Rust、`WindowControls.tsx`。

## 设计

- 点击路径：最大化任意应用，标题栏显示 `[图标] 文件管理器 [还原] [×] | …页签/操作… 空白 … 主题 语言 系统 - □ ×`。
- 最大化时无最小化；要最小化先还原，或用 Dock。
- 复用现有标题栏、`preview-toolbar-icon` 按钮与 `--tw-*`，不新增颜色与字号。

## 任务

1. 先写会失败的测试：`desktopSnapLayoutsChrome.test.ts` 的源码/CSS 断言，`host-desktop.spec.ts` 的最大化无最小化且标题块在语言切换左侧。
2. 实现 DesktopAppWindow 与 App.css。
3. 更新受影响的基线与 `docs/TEST_MATRIX.md`。
4. 硬编码禁检与 `./scripts/run-all-tests.sh`。

未自动化：真实 Windows/Linux 系统按钮（浏览器里 `WindowControls` 不渲染），需目测。
