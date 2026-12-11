# Workbench 最大化：左上豁口 + 分屏菜单被挡

## 要保住的旧行为

- 单击最大化仍铺满桌面；restore 回到浮窗；现有 maximize/restore E2E 仍过。
- 非最大化浮窗上悬停最大化按钮，分屏菜单仍弹出可用。
- FileWisely 文档页签在浮窗标题栏的圆角/贴底样式不变。
- Dock、贴格、chrome 契约、材质契约不回退。

## 架构

| 落点 | 改动 |
|------|------|
| `src/App.css` | `desktop-app-chrome-mode` 时抬高 `.chrome-titlebar` 的 z-index（高于 desktop float 34000+，低于 dialogs 36000），避免分屏飞出层被最大化窗体盖住 |
| `src/App.css` / `EditorWiselyWindow.css` | 最大化标题栏填满 chrome 高度：页签不再 `flex-end` 留玻璃条；去顶圆角与 `::before/::after` 凹角，消除左上豁口 |
| `src/lib/chromeContract.test.ts` / `desktopSnapLayoutsChrome.test.ts` | 契约锁 z-index 与最大化页签平铺 |
| `e2e/host-desktop.spec.ts` | 最大化后悬停 restore，分屏菜单可见且命中点在菜单上 |

根因：

1. **分屏被挡**：最大化时标题栏 portal 到 `.chrome-titlebar`（z-index 25100），飞出层画在桌面内容区；最大化 float 为 34000+，整层盖住菜单。
2. **左上豁口**：最大化头被压成 34px，文档页签 30px 且 `align-self:flex-end`，上方留出玻璃条；active 页签 `--tw-bg` + 顶圆角/凹角补丁贴在玻璃底上，左上角出现缺口。

## 设计

1. Workbench（及任一桌面应用）最大化后，chrome 标题栏整条与内容面同色铺满，页签贴满高度、无顶圆角豁口。
2. 悬停右上角 restore/maximize：分屏菜单完整露在内容之上，可点选。
3. 浮窗（未最大化）页签外观不变。

## 编码任务

### Task 1: 失败契约 + E2E

- [x] 契约：chrome mode 下 `.chrome-titlebar` z-index ∈ (34000, 36000)。
- [x] 契约：chrome mode 最大化头内 `.editorwisely-tabs` 不再 `flex-end`；active 页签无顶圆角凹角。
- [x] E2E：最大化 Workbench/Files 后悬停 maximize，菜单可见，且菜单中心点 `elementFromPoint` 落在菜单上。
- [x] 见红。

### Task 2: 接线

- [x] `App.css` 抬高 chrome mode titlebar z-index；最大化头背景与页签平铺规则。
- [x] 单测 / E2E 绿。

### Task 3: 收口

- [x] `./scripts/run-all-tests.sh` 全绿。
