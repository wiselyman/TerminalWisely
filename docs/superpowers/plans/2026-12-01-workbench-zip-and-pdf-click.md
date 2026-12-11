# Workbench ZIP 卡死 + PDF 点击无反馈

**Goal:** ZIP（及同类 OFV 预览）有路径即可打开，不再永远 Loading；PDF 在树点击的同步阶段就刷出打开反馈。

## 要保住的旧行为

- PDF 原生预览、Office 仍要 bytes、热保活与高度链仍在。

## 架构

- [`FileWiselyDocumentPreview.tsx`](src/components/desktop/FileWiselyDocumentPreview.tsx)：`loadBytes` 仅 Office + PDF 暖缓存；zip/image/epub 等有 `sourcePath` 即走 OFV，不卡 `cached.bytes`。
- [`EditorWiselyTree.tsx`](src/components/desktop/EditorWiselyTree.tsx)：点击文件时先 `onOpenIntent`（同步），再 `onOpen`。
- [`FileWiselyWindow.tsx`](src/components/desktop/FileWiselyWindow.tsx)：`onOpenIntent` 里 `flushSync` 设置 opening 遮罩。

## 设计

- 点 ZIP：下载中有加载反馈；落盘后列出压缩包内容，不再永久 Loading preview…。
- 点大 PDF：手指点下即见打开进度，不再先空白一阵。

## 任务

1. 失败契约测试。
2. 实现。
3. 单测 + 相关 E2E。
