# Workbench Markdown 去掉重复侧栏，控件靠右

## 要保住的旧行为

- Workbench 左侧 `EditorWiselyTree` 仍在；树头折叠、面包屑、右键菜单不变。
- Markdown 打开仍可单击 Workbench 树；大纲面板仍可打开。
- 源码切换、文档菜单（打开/保存/导出）仍可用。
- 非嵌入的 MarkWisely（若存在）仍可有自己的侧栏开关。

## 架构

- [`MarkWiselyWindow.tsx`](src/components/desktop/MarkWiselyWindow.tsx)：`embedded` 时不渲染 `MarkWiselySidebar`、不放侧栏开关；源码/菜单/大纲进 `headerActions`（右侧）。
- [`FileWiselyWindow.css`](src/components/desktop/FileWiselyWindow.css)：嵌入工具条右对齐。
- E2E / 契约测试改掉「嵌入态必须有 sidebar-toggle」的断言。

## 设计

打开 Workbench Markdown：左侧只有目录树。标题/工具行右侧是源码、菜单、大纲，与图 2 / 文本编辑器控件簇同侧。不再出现「文件 + 最近打开」第二棵树。
