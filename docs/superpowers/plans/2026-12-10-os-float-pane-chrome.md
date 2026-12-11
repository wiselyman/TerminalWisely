# Files / Workbench OS pane + float chrome

## 要保住的旧行为

- Files 左树仍偏灰、列表仍偏白（Finder 层次不变）。
- 浮窗仍是 dual-shell：壳透明、无壳级 blur；标题栏 `--tw-glass` + blur；body 不透明。
- 最大化去发丝线、分屏菜单可点、控件位置与 Dock 布局不变。
- `shellMaterialContract` / chrome 契约继续闸门；视觉基线随材质更新。

## 架构

| 落点 | 改动 |
|------|------|
| `tokens.css` | 增加共享 `--tw-tree-pane`；软化浅色（及对应暗色）`--tw-glass-border` / `--tw-elevated-shadow`；标题分隔用更软 token |
| `files.css` | Files 树改用 `--tw-tree-pane` |
| `EditorWiselyWindow.css` / `FileWiselyWindow.css` / MarkWisely | Workbench 树同色；内容/欢迎/编辑面改 `--tw-surface` |
| `shellMaterialContract` + pane chrome 契约 | 锁树一致、内容白、软边 token |
| 视觉基线 | Files / Workbench / local-files / markwisely 按需更新 |

## 设计

1. Files 与 Workbench 并排：两侧左树同灰，右侧内容同白。
2. 浮窗边缘更软、阴影更像系统窗；标题栏仍磨砂，舞台透得见。
3. 最大化仍无多余灰线；页签与工具位置不变。

## 编码任务

### Task 1: 失败契约

- [x] 树背景同用 `--tw-tree-pane`；Workbench 内容 `--tw-surface`。
- [x] 软化后的 glass-border / elevated-shadow 被契约锁住；壳仍透明无 blur。
- [x] 见红。

### Task 2: 接线

- [x] token + CSS；契约绿。

### Task 3: 收口

- [x] 更新视觉基线；`./scripts/run-all-tests.sh` 全绿。
