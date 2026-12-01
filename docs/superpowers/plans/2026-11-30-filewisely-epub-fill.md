# FileWisely EPUB 铺满内容区

## 要保住的旧行为

- Markdown、PDF、图片和 Office 预览仍铺满 FileWisely 内容区，目录树保持可见。
- EPUB 章节正文仍在内容区阅读，文档页签和阅读进度不变。
- 最大化时 Dock 仍可从底边唤出，不另做一条底部栏。

## 架构

- 只改 `src/components/desktop/FileWiselyWindow.css`。
- 查看器自带的 `.ofv-epub-reader` 有 `max-height: min(760px, 74vh)`。FileWisely 在自己的内容区里覆盖这条限制。

## 设计

- 打开 EPUB 时，阅读面从标题栏下沿延伸到窗口底边，不再在底部留出一段空白。
- 章节仍在阅读面里滚动。

## 任务

1. 先写会失败的样式断言：FileWisely 内容区里的 EPUB 阅读面取消 74vh 上限并占满高度。
2. 补上覆盖样式。
