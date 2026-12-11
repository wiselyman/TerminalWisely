# 浅色标题栏对比度

## 要保住的旧行为

- 暗色主题标题/顶栏观感不变。
- 桌面浮窗结构、最大化/贴格、Dock 行为不变；只改浅色材质对比。

## 架构

- `tokens.css`：加深浅色 `--tw-titlebar-bg` / `--tab-strip-bg`。
- `files.css` / `desktop.css`：标题条统一 `--tw-titlebar-bg`。
- chrome 契约断言浅色条不得贴白。

## 设计

浅色标题条实色 `#d8dde3`，顶栏 `#d2d7dd`；浮窗头用 titlebar token，底边 `--tw-border`。
