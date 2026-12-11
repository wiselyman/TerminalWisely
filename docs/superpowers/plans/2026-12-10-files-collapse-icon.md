# Files「全部折叠」图标可读

## 要保住的旧行为

- 点击仍调用 `collapseAllDirectories`；`data-testid="local-fs-tree-collapse-all"` 与 tooltip「全部折叠」不变。
- Workbench 树已有 `FoldVertical`，行为不变。

## 架构

| 落点 | 改动 |
|------|------|
| `LocalFsPanel.tsx` / `LocalDesktopFileManager.tsx` | `⊟` → Lucide `FoldVertical`（与 EditorWiselyTree 一致） |
| `fileWiselyTreeMenu.test.ts` | 断言不再使用 `⊟`，含 `FoldVertical` |

## 设计

Files 工具条「全部折叠」与 Workbench 同图标；悬停仍显示「全部折叠」。

## 编码

- [x] 失败契约：Files 面板无 `⊟`，有 FoldVertical。
- [x] 接线；测试绿。
- [x] 全量测试。
