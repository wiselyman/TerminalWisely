# 过大文件立刻页内提示（不回欢迎页）

## 要保住的旧行为

- ≤200MB 的 zip/tar.gz/PDF/图片仍可预览。
- broken.pdf 等失败仍在预览区 `role="alert"`，不回欢迎页。
- `.deb` 仍走 unsupported 文案。

## 架构

- `previewStore.openPreview`：客户端已有 `sizeBytes` 且过大时不 invoke；`ERR_PREVIEW_TOO_LARGE` 保留页签并写 `error`（不再 remove）。
- `FileWiselyWindow.openPath`：preview 路径先 `probeFileWiselyBytes`，把 size 传给 openPreview / 写入 memory。
- `FileWiselyDocumentPreview`：本机/已知 size 过大时直接显示 `errors:ERR_PREVIEW_TOO_LARGE`，不挂 OFV。

## 设计

点击过大压缩包 → 页签留在该文件 → 内容区立刻「文件过大，暂不支持预览」→ 不退回 Workbench 欢迎页。
