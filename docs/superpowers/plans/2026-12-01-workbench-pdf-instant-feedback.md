# Workbench PDF 点击立即反馈

**Goal:** 点击 PDF 后立刻出现打开/进度反馈；后台读字节只暖缓存，不中途换 iframe src 把进度条晚半拍甩出来。

## 要保住的旧行为

- 原生 PDF、热保活、高度铺满、关 tab 释放 URL 仍在。
- CJK/异常路径仍可用 bytes→blob 兜底（无 path 或 path 失败时）。

## 架构

- [`NativePdfPreview.tsx`](src/components/preview/NativePdfPreview.tsx)：有 `path` 时 iframe 固定走 `convertFileSrc`；bytes 只 `retainPreviewPdfUrl` 不改正在播的 src。
- [`FileWiselyWindow.tsx`](src/components/desktop/FileWiselyWindow.tsx)：`openPath` 在任何 `await` 前写入 `activePath` + preview tab。
- 远程尚无 cachePath 时用同一套 opening 进度 UI，不用干等 empty-state。

## 设计

- 点击后下一帧即见「正在打开 PDF…」+ 进度条（或已有引擎）。
- 不出现：空白一会 → 才突然进度 → 再出 PDF。

## 任务

1. 失败测试：path 优先不因 bytes 换 src；openPath 先激活。
2. 实现。
3. 相关单测 + PDF E2E。
