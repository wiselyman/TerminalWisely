# Desktop Snap Layouts 修好可用 + 五种布局

## 要保住的旧行为

- 单击最大化仍整面铺满；现有 maximize/restore E2E 仍过。
- 贴格仍用 `setAppMaximized(false)` + `setAppFrame`；填空其它已开应用仍可用。

## 架构

- [`desktopSnapLayouts.ts`](src/lib/desktopSnapLayouts.ts)：布局改为图中三种 + 左右变体上下、三栏左右变体。
- [`DesktopSnapLayoutsMenu.tsx`](src/components/desktop/DesktopSnapLayoutsMenu.tsx) / CSS：消除悬停空隙导致菜单消失；点格不被拖拽抢走。

## 设计

五种：左右对切、上下对切、左整右上下、上整下左右、四宫。悬停最大化弹出；鼠标可沿锚点移入菜单而不关闭。
