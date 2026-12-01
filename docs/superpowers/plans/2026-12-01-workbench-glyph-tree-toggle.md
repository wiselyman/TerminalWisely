# Workbench glyph and tree toggle in title bar

**Goal:** Workbench 图标换成清晰的侧栏工作台外形；目录收起按钮放到窗口左上角，收起后左侧不再留竖条。

## 要保住的旧行为

- Dock 仍只有一个 `filewisely`，可见名 Workbench / 工作台，test id 不变。
- 目录仍可收起/展开；`editorwisely-tree-toggle` 仍可点。
- 文档页签仍在标题栏；全屏时控件仍进 chrome。

## 架构

- 图标：`WorkspaceToolIcons.tsx` 的 `FileWiselyIcon`；测试 `dockGlyphs.test.ts`。
- 收起钮：`FileWiselyWindow.tsx` 放进 `headerLeadingActions` 最左侧；树打开时不再塞进树头；收起时 workspace 不再渲染单独竖条。CSS 删掉 `.filewisely-workspace > .filewisely-tree-toggle`。E2E `places the tree collapse control…` 改断言。

## 设计

- 图标：圆角窗框 + 左侧竖分割，表示侧栏工作台；白描边，无三角、无花括号、无胶片。
- 收起钮：标题栏最左（图标/标题旁），与现有 `editorwisely-tree-action` 同款；收起后内容区顶满左侧。
