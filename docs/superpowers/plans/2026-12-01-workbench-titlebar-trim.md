# Workbench title bar trim · icon redesign consult

**Goal:** 标题栏去掉多余的 Workbench 文案与窗口角标；Dock 图标另定方案后再改。

## 要保住的旧行为

- Dock / 桌面图标标签仍是 Workbench / 工作台。
- `aria-label` / 对话框名仍可用 `desktop.appFileWisely`。
- 收起钮仍在标题栏左侧；页签仍在标题栏。

## 架构

- `FileWiselyWindow`：`showWindowTitle` 关掉；`leading={null}` 不画角标。
- `DesktopAppWindow`：`leading !== undefined` 才用传入值；最大化标题也受 `showWindowTitle` 约束。
- E2E 里对 FileWisely 窗口标题「Workbench」的断言改为不出现。

## 设计

- 标题栏从左到右：收起钮 → 文档页签 → 窗控。无 Workbench 字、无应用角标。
- 有文档页签时标题栏仍保持 36px 高度（原先靠 `has-visible-title`），避免页签溢出。
- Dock 图标：本轮只征询，不改图形。
