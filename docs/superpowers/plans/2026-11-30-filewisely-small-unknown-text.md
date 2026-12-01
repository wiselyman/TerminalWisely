# 小体积未知后缀按明文尝试打开

## 要保住的旧行为

- `.txt`、`.cpp`、`.md`、`.cmake` 的打开方式不变。
- `.png`、`.pdf` 仍预览。
- 新建文件时，未知后缀仍拒绝。
- 未提供大小时，未知后缀仍不打开。
- 读到空字节或非 UTF-8 时，编辑器仍拒绝该文件。

## 架构

- `fileWiselyViewForPath(path, sizeBytes)` 在 `src/lib/fileWiselyRouting.ts`。未知后缀只有在大小不超过 `MAX_TEXT_PREVIEW_BYTES` 时进入编辑器。
- `probeFileWiselyBytes` 复用本机 `get_local_path_size` 和远程 `get_path_size`，不新读文件内容。
- `FileWiselyWindow.openPath` 在路由结果是 unsupported 时先取大小，够小才调用现有编辑器打开。

## 设计

- 点开不超过 2 MB 的未知后缀文件，正文进入文本编辑器。
- 超过 2 MB 的未知后缀仍显示「暂不支持预览此文件类型。」
- 内容不是明文时，编辑器显示已有的二进制错误。

## 任务

- [x] 先写会失败的路由测试。
- [x] 按大小尝试打开未知后缀。
- [x] 跑硬编码禁检和全量测试。
