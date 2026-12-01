# Files 打开文件只进入 FileWisely

## 要保住的旧行为

- 双击文本文件仍打开 FileWisely，窗口不自动最大化，正文仍在文本编辑器里。
- Markdown 仍是所见即所得，PDF 和图片仍在 FileWisely 里预览，不支持的类型仍显示现有提示。
- 直接调用预览接口的旧预览窗测试保持不变。Dock 仍然只有 FileWisely 这一个文件应用。
- 不新开 SSH，沿用当前桌面目标上的会话。

## 架构

- 待打开路径放在 `src/lib/fileWiselyOpen.ts`。调用方启动当前目标上的 FileWisely 并记下路径。
- `FileWiselyWindow` 取走路径后调用已有的 `openPath`，继续用 `fileWiselyViewForPath` 区分 Markdown、文本、预览和不支持的类型。
- `MarkWiselyWindow` 和 `EditorWiselyWindow` 仍嵌在 FileWisely 里。

## 设计

- Files 双击、「编辑和预览」和「用全能文件台打开」都打开 FileWisely 并显示该文件。
- 搜索结果和系统丢进来的本地文件走同一入口。旧预览浮窗不再被这次点击抬起。

## 任务

- [x] 先写会失败的打开测试。
- [x] 实现待打开队列，并让 Files、搜索和系统打开都走 FileWisely。
- [x] 更新测试矩阵，跑硬编码禁检和全量测试。
