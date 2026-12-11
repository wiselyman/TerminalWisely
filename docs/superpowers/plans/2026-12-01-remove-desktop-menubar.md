# Remove Desktop menubar

**Goal:** Drop the TW / hostname / clock menubar so Desktop no longer stacks a third chrome bar.

## 要保住的旧行为

- Dock, desktop icons, floating windows, maximize + dock reveal unchanged
- Host hostname remains on the bottom HostStats status bar
- Outer app titlebar / workspace tabs unchanged

## 架构

- Stop rendering `.host-desktop-menubar` in `DesktopPanel.tsx`
- Remove or stop exporting unused `DesktopClock` if nothing else uses it
- Update `shellMaterialContract` menubar/TW assertions; keep Dock glass contracts

## 设计

- Desktop stage starts under the app titlebar; Files / Workbench windows keep their own titlebars
- No clock relocation (user said clock is not required)
