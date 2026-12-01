# Workbench 叠层文档图标

**Goal:** Dock / 桌面 Workbench 图标改为两张错开的文档页，不再像侧栏收起。

## 要保住的旧行为

- Dock 标签仍是 Workbench / 工作台；`filewisely` 应用顺序不变。
- 标题栏仍不显示 Workbench 字与角标。
- 图标仍走 `FileWiselyIcon` + `currentColor`，无硬编码色值。

## 架构

- 只改 `src/components/WorkspaceToolIcons.tsx` 的 `FileWiselyIcon` 路径。
- 测试：`src/components/desktop/dockGlyphs.test.ts` 断言叠层页、禁止侧栏分割线。
- 若视觉基线捕获 Dock 图标，更新 `e2e/ui-visual-baselines` 相关 snapshots。

## 设计

- 两张圆角矩形：后页右上偏移，前页左下叠在上面；可选前页三条短横线表示正文。
- 与 Files（文件夹）、收起钮（双竖条）形状拉开。

## 任务

- [ ] 更新 `dockGlyphs.test.ts` 为叠层文档断言并看到失败
- [ ] 实现 `FileWiselyIcon`；单元通过后跑全量（含必要 snapshot 更新）
