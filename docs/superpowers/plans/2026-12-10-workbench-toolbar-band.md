# Workbench 次级工具带对齐

## 要保住的旧行为

- Workbench 左树 / 右编辑仍可用；路径、搜索、大纲等按钮仍在原位。
- Finder 式灰树 + 白内容层次不变。
- 浮窗 dual-shell、最大化去发丝线契约不回退。

## 架构

| 落点 | 改动 |
|------|------|
| `EditorWiselyWindow.css` | `.editorwisely-tree-head` 与 `.editorwisely-toolbar` 同高度；右侧工具条改用 `--tw-bg` 作次级带，与白标题/白正文分层 |
| `osPaneChromeContract` 或专用契约 | 锁同高 + 右条非 `--tw-surface` |

根因：树头与编辑工具条分属两套样式，高度 36 vs 34；右条误用内容白，与标题栏糊成一片。

## 设计

1. 左右次级工具带底边对齐，同为 36px 密带。
2. 右侧工具条为浅灰 `--tw-bg`，夹在白标题与白编辑器之间，能看出一层 chrome。
3. 左侧仍跟树灰柱一体（可不另设底，高度对齐即可）。

## 编码任务

### Task 1: 失败契约

- [x] 两处 `min-height: 36px`；`.editorwisely-toolbar` 背景为 `--tw-bg`。
- [x] 见红。

### Task 2: 接线

- [x] 改 CSS；契约绿。

### Task 3: 收口

- [x] `./scripts/run-all-tests.sh` 全绿（基线若漂移再更新）。
