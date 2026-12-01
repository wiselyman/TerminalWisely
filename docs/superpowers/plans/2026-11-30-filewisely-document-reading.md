# FileWisely 文档阅读与进度

## 要保住的旧行为

- 图片、压缩包、音视频仍走现有预览，不进文本编辑器。
- 小于 2 MB 的未知后缀仍按明文尝试；`.img` 这类没有被列进文档类型的文件保持原规则。
- PDF、图片仍在 FileWisely 内容区打开，目录树保持可见，远程文件仍复用现有 preview 缓存，不另开 SSH，也不再出现底部预览停靠条。
- Word、PPT、Excel 今天已经归类为 `office`，并进入现有的 Office 预览。这次不换成外部转换程序。
- 文档页签、右键关闭和标题栏收缩保持原样。

## 架构

- 类型判断仍只有一处。`src/lib/fileType.ts` 增加书籍后缀 `epub`、`mobi`、`azw`、`azw3`。小于 2 MB 的 EPUB 不再掉进明文尝试。Rust 的 `classify_preview_kind` 同步这四个后缀，远程打开时按二进制预览下载。
- Word / PPT / Excel 继续用现有 `officePlugin`。不探测、不调用本机的 LibreOffice 或其他转换器。
- EPUB 用现有 `epubPlugin`。MOBI、AZW、AZW3 用章节阅读组件解析无加密的 PalmDOC / KF8。带亚马逊锁的文件只显示锁住说明。
- FileWisely 里的 PDF 改用已经配置好的 pdf.js，才能记下页码。远程 PDF 仍读缓存下来的本地文件。
- 进度按 `desktopTargetKey` 加绝对路径存在本机 `localStorage`。不往主机磁盘写 sidecar，也不修改原文件。

## 设计

- 书籍在内容区按章节阅读，书名在顶部文档页签。加密的 Kindle 文件显示「这本书被锁住了」。
- Word 按滚动位置，PPT 按当前幻灯片，Excel 按当前工作表，PDF 按页码。
- 再次打开同一主机上的同一路径时回到上次位置。另一台主机上的同名路径不沿用这份进度。
- 进度在停留约半秒后写入。关闭页签或窗口时再写一次。
