# Workbench zip 卡死 + 大 PDF 点击无响应

**Goal:** zip/图片等预览能打开；大 PDF 不再因整文件读进 JS 卡住主线程，点击即有反馈。

## 要保住的旧行为

- PDF 仍原生引擎；Office 仍要 bytes；热保活与 opening 反馈仍在。

## 架构

- [`FileWiselyDocumentPreview.tsx`](src/components/desktop/FileWiselyDocumentPreview.tsx)：
  - `loadBytes` 仅 Office（word/slides/sheet）；**PDF 不 readLocalBytes**。
  - zip/image/epub 等：`sourcePath` 就绪即走 `OfvReadonlyPreview(path)`，不强制等 `cached.bytes`。
- 修回归：先前 `packageKind !== null` 把 zip 的 loadBytes 关掉，又要求 bytes → 永远 Loading。

## 设计

- 点 zip：远程拉到 cache 后列出内容；不再卡 Loading preview…
- 点大 PDF：立刻 opening；用 path/`convertFileSrc` 交给引擎，不把整 PDF `number[]` 进主线程。

## 任务

1. 失败契约测试。
2. 实现 DocumentPreview 分支。
3. 单测 + host-desktop PDF/相关 E2E。
