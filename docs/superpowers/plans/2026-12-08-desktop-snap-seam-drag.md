# Desktop Snap 接缝拖动改比例

## 要保住的旧行为

- 贴格仍固定分区、盖 Dock、不可整窗拖拽/边角缩放。
- 五种布局与填空仍可用；还原仍清贴格。

## 架构

- [`desktopSnapLayouts.ts`](src/lib/desktopSnapLayouts.ts)：从归一化 placements 求接缝、拖动后回写两侧比例。
- Store：`patchSnapPlacements` 一次更新多个贴格窗。
- 新 [`DesktopSnapSeams.tsx`](src/components/desktop/DesktopSnapSeams.tsx) 挂在桌面 surface，渲染可拖接缝。

## 设计

等分后接缝处出现拖条；拖动只改相邻分区比例，分区仍铺满、仍盖 Dock。
