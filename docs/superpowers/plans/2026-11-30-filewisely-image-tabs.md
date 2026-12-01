# FileWisely 图片不再另开底部页签

## 要保住的旧行为

- 本机图片和 PDF 仍在 FileWisely 内容区预览，目录树保持可见。
- 直接打开旧预览并最小化后，底部预览停靠条仍出现，点页签可以恢复旧预览窗。
- FileWisely 的文档页签、右键关闭和标题栏收缩保持原样。
- 远程图片仍复用现有 preview 缓存，不另开 SSH。

## 架构

- `previewDockVisible` 决定底部停靠条是否出现。FileWisely 托管某个会话时，该会话的停靠条不出现。
- `previewStore.hostPreviewInFileWisely` 在 `openPreview` 之前记下托管会话。`openPreview` 看到托管标记后保持最小化，避免抬起旧预览窗。
- `PreviewDock` 用这个判断决定是否渲染。
- `FileWiselyWindow` 关闭图片页签或关闭窗口时，关闭对应的 preview 缓存页签。

## 设计

- 在 SSH 主机上打开图片或 PDF：画面在 FileWisely 内容区，文件名在 FileWisely 顶部文档页签。屏幕底部不出现图片页签，也不出现「展开编辑器」。
- 关闭 FileWisely 里的图片页签后，底部也不留下该图片。
- 旧预览窗自己的最小化停靠条不受影响。

## 任务

- [x] 先写会失败的测试：FileWisely 托管会话时，即使预览已最小化且有页签，底部停靠条也不显示。
- [x] 接上托管标记，并在关闭 FileWisely 图片页签时释放 preview 缓存。
- [x] 更新 `docs/TEST_MATRIX.md`，跑硬编码禁检和全量测试。
