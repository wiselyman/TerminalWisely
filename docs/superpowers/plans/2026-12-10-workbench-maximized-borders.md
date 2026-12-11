# Workbench 最大化：去掉边界灰线

## 要保住的旧行为

- 最大化 / restore、树折叠、文档页签、嵌入 MarkWisely 工具（源码 / 菜单 / 大纲）仍可用。
- 浮窗（未最大化）仍可有标题底边与窗口描边，材质契约不回退。
- 现有 maximize / snap / MarkWisely 布局契约与 E2E 仍过。

## 架构

| 落点 | 改动 |
|------|------|
| `src/App.css` | `desktop-app-chrome-mode` 下去掉 `.chrome-titlebar` 底边 |
| `src/styles/desktop.css` | 最大化 float 的 `.desktop-app-window-body` 背景改为 `--tw-bg`，避免 surface/内容色差描边 |
| `src/components/desktop/FileWiselyWindow.css` | 最大化时嵌入工具条去 `border-bottom` |
| `src/components/desktop/MarkWiselyWindow.css` | `.markwisely-editor .vditor` 明确无边框（与 preview host 一致） |
| `src/lib/chromeContract.test.ts` / 专用契约 | 锁上述规则 |

根因：最大化后标题栏底边、嵌入 Markdown 工具条底边、body `--tw-surface` 与正文 `--tw-bg` 色差、以及编辑器外框叠在一起，形成多条灰线。

## 设计

1. Workbench 最大化铺满后：标题栏与正文之间、左右边缘、正文四周不再出现多余灰线。
2. 嵌入工具仍在内容区右上可用；只去掉分隔线，不挪控件。
3. 浮窗未最大化时保持原有分隔，避免和桌面背景糊成一片。

## 编码任务

### Task 1: 失败契约

- [x] chrome mode：`.chrome-titlebar` 含 `border-bottom: 0`（或等价无底边）。
- [x] 最大化：`.desktop-app-float.is-maximized .desktop-app-window-body` 背景为 `--tw-bg`。
- [x] 最大化：`.is-maximized … .desktop-app-embedded-actions` 无 `border-bottom` 实线。
- [x] `.markwisely-editor .vditor` 含 `border: none`（或 `border: 0`）。
- [x] 见红。

### Task 2: 接线

- [x] 按上表改 CSS；契约绿。

### Task 3: 收口

- [x] `./scripts/run-all-tests.sh` 全绿。
