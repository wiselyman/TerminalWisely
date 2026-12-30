# TerminalWisely

<p align="center">
  <img src="./docs/images/app-icon.svg" alt="TerminalWisely" width="160" height="160" />
</p>

[English](./README.md) | **中文**

**当前版本：0.1.8** · **最新版本：[下载最新版本](https://github.com/wiselyman/TerminalWisely/releases/latest)**

**AI 运维、桌面化远程 Linux、统一工作台。** 连接 SSH 主机，像用桌面一样操作远端，在同一会话里与 AI 协作，并在应用内编辑或预览远程文件。

[下载安装包](https://github.com/wiselyman/TerminalWisely/releases) · [自行构建](./BUILD.md)

<p align="center">
  <img src="./docs/images/v015-01-hosts.png" alt="图 1 — 主机目录" width="920" />
</p>
<p align="center"><em>图 1 — Home 主机目录：分组管理已保存 SSH，点开即进入该主机的 Desktop。</em></p>

---

## 三大重点

| 重点 | 含义 |
|------|------|
| **AI** | 内置模型，以及 Cursor / Codex / Claude Code；审批留在应用内。 |
| **桌面化远程 Linux** | SSH 工作区变成主机桌面：Dock、浮动窗口、状态栏。 |
| **工作台** | 一个窗口完成多文件远程（与本机）编辑与预览。 |

---

## AI

用自然语言提问。Agent 使用与终端**同一条**本机或 SSH 会话，不另开影子登录。只读探测可自动跑；变更需你批准。随时可停止。

- **Home** — 本机 Terminal 旁的 AI Local
- **SSH 主机 Desktop** — 已连接主机上的 AI Linux
- **运行时** — 内置模型 Profile，或本机已安装的 Cursor Agent / Codex / Claude Code
- **模型** — OpenAI 兼容、Ollama、Anthropic 兼容网关、Gemini

<p align="center">
  <img src="./docs/images/v002-02-model-picker.png" alt="图 2 — 模型选择" width="420" />
</p>
<p align="center"><em>图 2 — 切换已配置的模型 Profile，或进入「管理模型…」。</em></p>

<p align="center">
  <img src="./docs/images/v002-03-agent-picker.png" alt="图 3 — Agent 选择" width="420" />
</p>
<p align="center"><em>图 3 — 本机 CLI 就绪时可选 Cursor、Codex、Claude Code。</em></p>

| 你说 | 它会 |
|------|------|
| 「磁盘满了，找大目录」 | `df` / `du` 逐层查 |
| 「8080 谁占着」 | 查监听与进程；结束需批准 |
| 「nginx 502」 | 状态、日志、上游检查 |

---

## 桌面化远程 Linux

点开已保存主机，工作区变成这台机器的桌面。侧栏与状态栏不动；Dock 应用以圆角浮动窗打开。离开再回来，窗口还在。

**SSH Dock：** 文件、进程、浏览器（主机网络，含 `127.0.0.1`）、终端、AI Linux、端口转发（本地 / 远程 / 动态 SOCKS）、工作台。

**Home：** 主机目录启动器；Local Desktop 固定为第一个标签，含 Terminal、AI Local 和工作台（本机已有文件 / 浏览器 / 进程工具，不在 Home Dock 重复）。

**文件夹快捷方式：** 在文件或工作台里右键文件夹，选 **添加到桌面**。本机桌面和各 SSH 桌面各自保存快捷方式。SSH 桌面的快捷方式跟主机走，断开再连还在。

**文件列表：** 名称、种类、上次打开日期。点表头整格即可排序。再次打开目录或再次展开文件夹时重新列出。

<p align="center">
  <img src="./docs/images/v015-04-desktop.jpg" alt="图 4 — 主机桌面" width="920" />
</p>
<p align="center"><em>图 4 — 主机桌面：在已连接的 Linux 上同时打开终端与工作台。</em></p>

状态栏显示主机 CPU、内存、负载、磁盘读写与网络。

---

## 工作台

工作台（产品 id：FileWisely / 全能文件台）是 Home 与 SSH Desktop 上唯一的文件工作区。多文档共用标签栏；目录树跟随当前文件，并可收起。

**编辑** — 文本、Markdown（所见即所得 + 源码）、常见源码；语法高亮、查找替换、自动保存。

**预览** — PDF、图片、Office（Word / Excel / PowerPoint）。看图片时可用「上一张」「下一张」切换同一文件夹里的其他图片。

本机文件走 Home 文件系统；远程文件沿用当前 SSH 会话。

<p align="center">
  <img src="./docs/images/v015-02-workbench-edit.jpg" alt="图 5 — 工作台编辑" width="920" />
</p>
<p align="center"><em>图 5 — 工作台：在标签与目录树中编辑远程 shell 脚本。</em></p>

<p align="center">
  <img src="./docs/images/v015-03-workbench-preview.jpg" alt="图 6 — 工作台预览" width="920" />
</p>
<p align="center"><em>图 6 — 工作台：在同一窗口预览远程 PDF，并与其他已打开文件并存。</em></p>

---

## 快速开始

1. 添加 SSH 并连接，或从 Home 打开 Local Desktop。
2. 可选：打开 AI → 内置模型，或 Cursor / Codex / Claude Code。
3. 内置模式：Home → 设置（齿轮）→ 模型 → 添加模型 Profile（Base URL + 模型名）。Agent 页签会检测 Cursor / Codex / Claude CLI，并可为每个指定安装目录。
4. 对标记为系统变更的命令选择批准或拒绝。

---

## 下载

**Windows**、**macOS**（Apple Silicon / Intel）、**Linux**（deb、rpm、AppImage；x86_64 / ARM64）安装包见 [Releases](https://github.com/wiselyman/TerminalWisely/releases)。

AI 运行时已打包在应用内。首次打开 AI 时会在后台安装依赖。

### macOS

若提示「TerminalWisely」已损坏，无法打开：把应用拖进「应用程序」后执行：

```bash
xattr -cr /Applications/TerminalWisely.app
```

### Windows 本机终端

Local Desktop 终端使用 Windows PowerShell 5.1。安装包按架构内置 Microsoft Coreutils，仅在该终端进程中提供常见 Unix 风格命令，不改系统 PATH。

---

## 许可证

[MIT](./LICENSE)
