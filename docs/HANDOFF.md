# 当前交接（2026-12-30）

当前版本 **0.1.8**：桌面文件夹快捷方式；Files 名称 / 种类 / 上次打开；Workbench 同目录图片翻页；AI 聊天普通滚动；终端内边距同色；macOS 标题栏第一次点击；再次打开 Files 目录时重读。上一版 0.1.7：SSH 桌面新增端口转发；Home 设置页（常规 / 模型 / Agent）；状态栏 CPU 差分、BusyBox 进程 CPU/内存；最大化应用标题栏左侧页签式控件。更早的 0.1.6：外层安装/系统对话框产品名为 **TerminalWisely**；应用内文件工作台 Dock 文案仍是 **Workbench / 工作台**（内部 id 仍为 `filewisely`）。已保存主机连点会聚焦进行中的连接，不再误开 `(1)` `(2)`。桌面贴靠布局、浮动磨砂、最大化工作台铬条，以及 Files → 工作台打开（默认收起树 + 错位）已合入。

产品行为仍聚焦本机与 SSH Hosts：标题栏最左侧 Home 图标打开主机目录，目录按既有分组列出已保存 SSH Hosts。本机 Local Desktop 固定为 Home 图标后的第一个工作区标签，随后是 SSH Desktop 标签。工作区不再显示左侧 Hosts 列表或独立 Terminal 标签；本机与远程 Terminal、聊天作为对应 Desktop 内应用使用。Workbench 是 Desktop 唯一文件工作台，涵盖 Markdown、文本/源码编辑与 PDF/图片预览。

Home 使用本机聊天 scope；SSH Hosts 使用当前已连接会话，不另建 SSH 连接。Workbench 沿用对应工作区的文件读写和会话上下文。EditorWisely 与 MarkWisely 是它内部的文本和 Markdown 实现，不是独立应用入口。
