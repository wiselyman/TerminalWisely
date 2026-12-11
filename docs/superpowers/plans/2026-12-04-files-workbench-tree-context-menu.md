# Files / Workbench 树与右键菜单

## 要保住的旧行为

- Files 右键仍能完成现有动作；仅调整分组与空分隔线，不删功能。
- Home 本机 Files 仍不出现 SSH 专属项（靠回调门控）。
- Workbench：单击文件仍打开；单击目录仍展开/收起；上一级 / 选文件夹 / 隐藏文件 / 刷新仍在。
- Files 地址栏面包屑与列表/网格不变；本轮不加列浏览或手风琴树。

## 架构

- [`src/components/LocalFsContextMenu.tsx`](src/components/LocalFsContextMenu.tsx) + [`src/lib/localFsContextMenuGroups.ts`](src/lib/localFsContextMenuGroups.ts)：七组渲染，仅相邻两组都有可见项时画 separator。
- Workbench [`EditorWiselyTree.tsx`](src/components/desktop/EditorWiselyTree.tsx) 复用同一菜单；接线在 FileWiselyWindow。
- 方案 A：Workbench 树头 `LocalFsPathBreadcrumb`；两树 Collapse all。

## 设计

1. 标识/剪贴板 → 新建 → 传输 → 打开 → 归档 → 修改 → 信息
2. Workbench 树右键与 Files 同 target 对齐
3. 面包屑换 root + Collapse all；无 Miller / 扁平列表
