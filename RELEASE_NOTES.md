# TerminalWisely v0.1.6

## English

TerminalWisely 0.1.6 restores the outer product name to **TerminalWisely** for GitHub installers and OS open-with / file dialogs, while the in-app file workspace stays labeled **Workbench**. Connecting a saved host no longer opens a burst of `host` / `host (1)` / `host (2)` tabs. Desktop snap layouts, float glass, maximized chrome, and Files → Workbench open polish ship in this build.

- Install package and system file pickers show TerminalWisely; Workbench remains the Dock file-app label
- Saved-host connect dedupe: in-flight focus, shared in-flight promise, and a short post-connect cooldown stop accidental multi-open; a deliberate second session after the cooldown still works
- Desktop snap layouts / seams, float glass, maximized Workbench chrome, and Files collapse-all sharing Workbench’s FoldVertical affordance
- Opening a file from Files into Workbench prefers a collapsed tree and a cascaded window so it does not fully cover Files

## 中文

TerminalWisely 0.1.6 将外层产品名恢复为 **TerminalWisely**（GitHub 安装包与系统「打开方式」/文件对话框），应用内文件台仍显示 **工作台**。连接已保存主机时，连点/双击不再刷出 `host` / `host (1)` / `host (2)`。本版一并带上桌面贴靠、浮动磨砂、最大化铬条，以及 Files → 工作台打开时的布局打磨。

- 安装包与系统选文件归属应用名为 TerminalWisely；Dock 文件应用仍称工作台
- 主机连接去重：连接中聚焦已有标签、同主机并发共用一次连接，短冷却吞掉误触连点；冷却后再点仍可故意开第二个会话
- 桌面贴靠/缝拖、浮动磨砂、最大化工作台铬条，以及 Files「全部折叠」与工作台同用 FoldVertical
- 从 Files 打开文件进入工作台时默认收起目录树并错位窗口，避免整窗盖住 Files

# TerminalWisely v0.1.5

## English

TerminalWisely 0.1.5 refreshes the whole desktop shell with Dual materials: Soft Neutral in light mode and Cool Graphite in dark mode. Shared Window, Dock, Menubar, and Modal chrome use frosted elevation while keeping existing Dock apps, FileWisely Workbench behavior, and approval flows. Product docs now lead with three pillars: AI, desktop-style remote Linux, and Workbench multi-file edit/preview.

- Rebuild floating window, Dock, and menubar materials with original TW branding (no Apple assets)
- Cascade the same visual language through Home, Desktop, Files, Workbench, Terminal, and AI chat
- Keep maximize flush edges, Dock reveal, modal compact actions, and `light` / `dark` theme switching
- Rewrite README around AI, desktop remote Linux, and Workbench; refresh screenshots; keep Workbench format claims short

## 中文

TerminalWisely 0.1.5 用 Dual 材质刷新整套桌面壳：浅色 Soft Neutral、深色 Cool Graphite。共享的窗口、Dock、菜单栏与对话框使用磨砂层级，同时保留现有 Dock 应用、FileWisely 工作台行为与批准流程。产品说明改为三大重点：AI、桌面化远程 Linux、工作台多文件编辑与预览。

- 重建浮动窗、Dock、菜单栏材质，使用自有 TW 字标（不含 Apple 资源）
- 同一视觉语言贯通 Home、Desktop、Files、Workbench、Terminal 与 AI 聊天
- 保留最大化贴边、Dock 唤出、对话框右下角紧凑动作，以及 `light` / `dark` 主题切换
- 重写 README 三大卖点并更新截图；工作台格式说明保持精简

# FileWisely v0.1.4

## English

FileWisely 0.1.4 is the only file workspace on the Home Desktop and on each SSH Host Desktop. The Dock label is **Workbench**. Markdown, text, source, PDF, images, Office documents, and EPUB open in that one window. MarkWisely and EditorWisely are no longer separate Dock apps.

### Highlights

- **One Workbench** — open Markdown, text, source, PDF, images, Word/Excel/PowerPoint, and EPUB from the directory tree or the Files tool. The welcome page opens any supported file in one step.
- **Shared document tabs** — documents share one title-bar tab row. The tree collapse control lives in the title bar so a collapsed tree leaves no side strip.
- **Directory tree** — file-type icons, full names, remembered width, parent/choose/hidden/refresh, and follow-the-active-file.
- **Markdown** — WYSIWYG and source editing, outline, search, draft recovery, and import or export stay in the document area.
- **Text and source** — syntax highlighting, find and replace, save, and protection when a read or write fails.
- **Rich previews** — Office and EPUB open in-app; PDF and images keep their own tabs; loading and fullscreen chrome stay clean.
- **Desktop chrome** — floating windows use rounded corners; maximized apps still fill the stage edge-to-edge.
- **Local and SSH files** — local files use the Home filesystem. Remote files use the SSH session that is already connected.

## 中文

FileWisely 0.1.4（全能文件台）是 Home Desktop 与每个 SSH 主机 Desktop 上唯一的文件工作台。Dock 显示为 **工作台**。Markdown、文本、源码、PDF、图片、Office 与 EPUB 都在这一个窗口里打开。Dock 不再单独提供 MarkWisely 和 EditorWisely。

### 主要更新

- **统一工作台** — 从目录树或 Files 打开 Markdown、文本、源码、PDF、图片、Word/Excel/PowerPoint 与 EPUB。欢迎页一次打开任意支持的文件。
- **统一文档标签** — 文档共用标题栏标签；目录树收起钮也在标题栏，收起后不留侧边空条。
- **目录树** — 文件类型图标、完整文件名、记住宽度，以及上级/选目录/隐藏项/刷新，并跟随当前文件。
- **Markdown** — 文档区内保留所见即所得与源码编辑、大纲、搜索、恢复草稿、导入和导出。
- **文本与源码** — 语法高亮、查找替换、保存，以及读写失败时保留正在编辑的内容。
- **丰富预览** — Office 与 EPUB 应用内阅读；PDF 与图片保留独立标签；加载与全屏边距更干净。
- **桌面外观** — 浮动窗口圆角；最大化仍直角铺满舞台。
- **本机与 SSH 文件** — 本机文件使用 Home 的文件系统。远程文件沿用已经连接的 SSH 会话。
