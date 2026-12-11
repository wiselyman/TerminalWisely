# Workbench PDF 打开/切换加速

**Goal:** 打开 PDF 与切回 PDF tab 明显变快，同时保留原生引擎完整精度与 CJK/路径兜底。

## 要保住的旧行为

- Workbench PDF 仍走 `NativePdfPreview`（原生 iframe），不用 OFV pdf.js。
- 测试 id 仍为 `filewisely-native-pdf` / `preview-native-pdf`。
- 关 tab 仍释放该文档的字节与 object URL，不泄漏。
- Office 多开 LRU（后台 destroy、字节预算）不变；本轮只放宽 PDF 的挂载/URL 策略。
- 多开 gate（`workbenchMultiTabLru.gate`）仍 PASS。

## 架构

- [`src/lib/previewPdfUrl.ts`](src/lib/previewPdfUrl.ts)：按 `previewByteCacheKey` 复用 blob URL；驱逐/关会话时 revoke。
- [`NativePdfPreview.tsx`](src/components/preview/NativePdfPreview.tsx)：可带 `cacheKey`；同步解析 src，避免先清空再加载；unmount 不 revoke 仍在缓存的 URL。
- [`FileWiselyDocumentPreview.tsx`](src/components/desktop/FileWiselyDocumentPreview.tsx)：有 `sourcePath` 时 PDF 不堵在整文件 `ArrayBuffer`；path 先画，bytes 作 CJK/失败兜底并喂 URL 缓存。
- [`fileWiselyOfficeKeep.ts`](src/lib/fileWiselyOfficeKeep.ts) + KeptPreviews：最近最多 **2** 个 PDF 保持挂载（隐藏），切回免冷启动 PDF 引擎。

## 设计

- 首次打开：本地/已落盘路径立刻 `convertFileSrc` 出画面；后台仍可拉 bytes 建立稳定 blob URL。
- 切到最近看过的 PDF：隐藏 iframe 直接显示，无整页重解析。
- 更冷的 PDF：复用缓存 blob URL 重挂 iframe（仍比重读文件+新建 blob 快）。
- 失败态文案与 empty-state 不变。

## 任务

1. 失败测试：PDF URL 复用、KeptPreviews 保活 2 个 PDF、DocumentPreview 不强制等 bytes。
2. 实现上述模块与接线。
3. 跑相关单测 + `workbenchMultiTabLru.gate` + 硬编码禁检。
