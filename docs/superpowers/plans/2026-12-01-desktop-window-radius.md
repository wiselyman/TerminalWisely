# 桌面浮动窗口圆角

**Goal:** Host / Local 桌面上的浮动应用窗用圆角，不再直角；最大化仍贴边直角。

## 要保住的旧行为

- 最大化窗口仍 `border-radius: 0`、无边框阴影，铺满桌面。
- Dock、侧栏图标圆角与现有 token 不变。
- 浮动窗仍用 `.preview-float-window` 壳（边框/阴影/`overflow: hidden`）。

## 架构

- 根因：`src/styles/desktop.css` 里 `.host-desktop-surface .desktop-app-float .preview-float-window` 把非最大化也写成了 `border-radius: 0`。
- 改法：非最大化不再覆盖圆角，继承 `.preview-float-window` 的 `12px`（即 `--tw-radius-lg`）；最大化规则单独保留直角。
- 测试：`src/lib/chromeContract.test.ts` 增加桌面窗圆角契约；必要时更新含浮动窗的视觉基线。

## 设计

- 浮动 Files / Workbench / Terminal 等窗口四角圆角，与 Dock 胶囊、图标圆角一致。
- 最大化仍直角贴边，不露桌面缝。
