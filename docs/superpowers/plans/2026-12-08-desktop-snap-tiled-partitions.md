# Desktop Snap 固定分区（盖 Dock、禁拖缩放）

## 要保住的旧行为

- 单击最大化仍整面铺满并盖 Dock；未贴格的浮窗仍可拖缩放。
- Snap 五种布局与填空其它已开应用仍可用。

## 架构

- `desktopStore`：应用增加 `snapped` + 归一化 `snapPlacements`；`has-maximized-app` 扩成最大化或贴格。
- `DesktopAppWindow`：贴格态用百分比铺满分区、去掉 resize/drag；贴格时标题栏留在窗内。
- `DesktopSnapLayoutsMenu`：贴格调用 `setAppSnapped` 而非普通 `setAppFrame`。

## 设计

贴格后窗口固定占满该分区（含原 Dock 区域），不可独立拖拽/缩放；底边仍可划出 Dock。还原按钮清除贴格回到浮窗。
