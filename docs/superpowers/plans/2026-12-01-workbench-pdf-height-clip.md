# Workbench PDF 只显示顶部一条

**Goal:** PDF 预览再次铺满内容区，不再只剩顶部一条白页。

## 要保住的旧行为

- 仍用 `NativePdfPreview` + 首次不确定进度；热 PDF 保活与 blob URL 复用不变。
- `preview-native-pdf` / `filewisely-native-pdf` testid 仍在。

## 架构

- 高度链：`.filewisely-reading-memory` → `.filewisely-native-pdf` → `.filewisely-pdf-stage` → iframe 必须整段 `flex`/`min-height:0`/`height:100%`。
- 改 [`FileWiselyWindow.css`](src/components/desktop/FileWiselyWindow.css) 与 [`desktop.css`](src/styles/desktop.css)；契约测锁住关键规则。

## 设计

- PDF 内容区整窗可滚看；深色底不再露出大块空白。
- 进度遮罩仍盖住整页舞台，load 后消失。

## 任务

1. 失败 CSS 契约测试。
2. 补高度规则。
3. 单测 + PDF E2E；相关回归。
