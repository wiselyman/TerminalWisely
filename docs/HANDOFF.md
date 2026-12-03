# 当前交接（2026-12-01）

当前版本 **0.1.5**：Dual 壳材质（浅色 Soft Neutral / 深色 Cool Graphite），共享 Window / Dock / Menubar / Modal；菜单栏有自有 TW 字标。产品行为仍聚焦本机与 SSH Hosts：标题栏最左侧 Home 图标打开主机目录，目录按既有分组列出已保存 SSH Hosts，不再单列 Local。本机 Local Desktop 固定为 Home 图标后的第一个工作区标签，随后是 SSH Desktop 标签。工作区不再显示左侧 Hosts 列表或独立 Terminal 标签；本机与远程 Terminal、聊天作为对应 Desktop 内应用使用。FileWisely 是 Desktop 唯一文件工作台，涵盖 Markdown、文本/源码编辑与 PDF/图片预览。

Home 使用本机聊天 scope；SSH Hosts 使用当前已连接会话，不另建 SSH 连接。FileWisely 沿用对应工作区的文件读写和会话上下文。EditorWisely 与 MarkWisely 是它内部的文本和 Markdown 实现，不是独立应用入口。目录树显示完整文件名，宽度可拖动并记住，头部可以上一级、选择文件夹、切换隐藏文件和刷新；PDF 与图片留在统一标签里，不会被弹回已打开的文本。欢迎页用同一个“打开文件”选择任意支持的文件，最近文件合并文本和 Markdown。
