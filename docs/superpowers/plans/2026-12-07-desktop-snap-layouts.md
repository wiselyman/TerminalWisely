# Desktop Snap Layouts

**Goal:** 桌面浮窗最大化按钮悬停弹出布局模板；点格贴当前窗，再点其它已开应用填剩余格。

## 要保住的旧行为

- 单击最大化仍铺满桌面表面；再点恢复到贴格前保存的 `frames[appId]`（现有 maximize/restore E2E 仍过）。
- 未悬停时不出现布局浮层；拖拽/八向缩放/Dock 隐藏与 reveal 不变。
- 各应用仍用原 `maximizeTestId`；新增布局控件用独立 `data-testid`。

## 架构

- `src/lib/desktopSnapLayouts.ts`：六套 layout、分区纯函数。
- `src/components/desktop/DesktopSnapLayoutsMenu.tsx`：悬停菜单 + 填空。
- `DesktopAppWindow.tsx`：最大化钮 hover；单击仍整面 maximize。
- `desktop.css` + i18n；`desktopApps.ts` 提供填空图标。

## 设计

悬停最大化约 400ms → 六模板；点格贴当前窗；有其它已开应用则填空，否则关闭。Esc/点外部关闭。单击最大化仍整面铺满。

## 编码任务

见 Cursor plan；本文件为五段落盘。
