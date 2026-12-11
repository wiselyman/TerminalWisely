# Workbench PDF 点击立刻上屏

**Goal:** 点击 PDF 的同一帧就出现打开反馈；不在 useLayoutEffect 里做 convertFileSrc/blob 挡住提交上屏。

## 要保住的旧行为

- 原生 PDF、高度铺满、热保活、path 优先不中途换 src、关 tab 释放仍在。

## 架构

- Tree/`openPath`：对已知 preview 用 `flushSync` 同步写入 activePath + tab + `openingPdfPath`。
- 内容区在 `openingPdfPath` 时叠 `PdfOpeningStatus`（不依赖 iframe 是否已挂上）。
- `NativePdfPreview`：首帧 `src=null` 先画进度；`useEffect`（非 layout）再设 path/src；`retainPreviewPdfUrl` 也放到 effect。

## 设计

- 点击后立刻：tab 选中 +「正在打开 PDF…」进度。
- 不再出现点完无响应、过一会才加载。

## 任务

1. 失败契约：flushSync / useEffect 设 src / opening overlay。
2. 实现。
3. 单测 + PDF E2E。
