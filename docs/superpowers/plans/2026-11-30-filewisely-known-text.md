# FileWisely 打开编辑器已认识的明文

## 要保住的旧行为

- `.txt`、`.cpp`、`.py`、`.md` 的打开方式不变。
- `.img`、`.bin` 这类未知后缀仍不打开。
- 读到空字节或非 UTF-8 时，编辑器仍拒绝该文件。
- PDF 和图片仍预览。

## 架构

- `recognizedEditorLanguage` 放在 `src/lib/editorWiselyText.ts`，复用现有文件名和后缀表。认不出来返回空，不再把所有未知文件都叫 text。
- `fileWiselyViewForPath` 在预览分类是 unsupported 时，若语言表认识该路径，就按语言打开：markdown 进 Markdown，其余进文本编辑器。

## 设计

- 点开 `toolchain.cmake`、`App.kt` 这类语言表已有的文件，正文出现在编辑器里，不再显示「暂不支持预览此文件类型。」
- 点开 `notes.mdx` 进入 Markdown。
- 点开 `disk.img` 仍是不支持。

## 任务

- [x] 先写会失败的路由测试。
- [x] 用语言表判断可打开的明文。
- [x] 跑硬编码禁检和全量测试。
