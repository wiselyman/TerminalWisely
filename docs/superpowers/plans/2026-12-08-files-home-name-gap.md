# Files 去掉多余 Home + Name 表头白缺口

## 要保住的旧行为

- 工具栏 Home / 后退 / 上级、面包屑跳转、树展开选中、列表排序与列内容不变。
- Local Desktop Files（`LocalDesktopFileManager`）与 SSH Files（`LocalFsPanel`）仍共用 `LocalFsContentsView` 列表头。
- 暗色主题与其它浮窗行为不动。

## 架构

| 落点 | 改动 |
|------|------|
| `src/components/LocalFsPanel.tsx` | 删除 `local-fs-tree-root`（侧栏多余 Home 行） |
| `src/components/LocalFsContentsView.tsx` | 表头补与行一致的 22px 图标占位列 |
| `src/styles/desktop.css` | 表头 grid 对齐行；去掉 `padding-left: 44px`；分割条不再露白底 |
| `src/styles/files.css` | 清理仅服务 tree-root 的样式 |
| `src/lib/filesListChromeContract.test.ts` | 契约：无 tree-root；表头含 `22px` 首列；分割条不透明白缝 |

## 设计

1. 侧栏直接从目录树节点开始，不再多一行 Home（工具栏 Home + 面包屑已覆盖回根）。
2. 列表表头与行同一套 `grid-template-columns: 22px minmax(160px, 1fr) …`，首格空占位，整行灰底连续。
3. `local-fs-split-resizer` 叠在树右边框上，不再多出一条露 `--tw-surface` 白底的竖缝。

## 编码任务

### Task 1: 失败契约

- [x] 新增 `src/lib/filesListChromeContract.test.ts`：断言 Panel 无 `local-fs-tree-root`；表头 grid 含 `22px`；header padding 不再 `44px`；resizer 用负 margin 叠边。
- [x] 见红。

### Task 2: 接线

- [x] 删 Home 行；表头加 spacer；CSS 对齐；resizer 修缝。
- [x] 契约绿。

### Task 3: 收口

- [x] `./scripts/run-all-tests.sh` 全绿。
