# Workbench PDF 首次打开进度

**Goal:** 首次打开 PDF 时给出明确加载反馈（不确定进度）；切回热 PDF 不闪进度。

## 要保住的旧行为

- 仍走 `NativePdfPreview`；`preview-native-pdf` / `filewisely-native-pdf` 仍在。
- 热 PDF 保活与 blob URL 复用不变；首次慢可接受。
- 无真实字节流 API，不做假百分比数字。

## 架构

- [`NativePdfPreview.tsx`](src/components/preview/NativePdfPreview.tsx)：`src` 就绪后挂 iframe，`onLoad` 前叠不确定进度条；热缓存命中且已 load 过不重闪。
- 样式复用现有 `--tw-*` 与 indeterminate bar 模式，写在 [`FileWiselyWindow.css`](src/components/desktop/FileWiselyWindow.css)。
- 文案：`fileWisely.openingPdf`（en/zh）。

## 设计

- 首次：内容区居中文案 + 不确定进度条（`role="progressbar"`，`aria-busy`）。
- iframe `load` 后进度消失，只留 PDF。
- 切回已 warm 的 PDF：无进度闪一下。

## 任务

1. 失败契约测试（源码含 progress / onLoad / testid）。
2. 实现组件 + CSS + i18n。
3. 相关单测 + PDF E2E；全量 `./scripts/run-all-tests.sh`。
