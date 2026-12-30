# TerminalWisely

<p align="center">
  <img src="./docs/images/app-icon.svg" alt="TerminalWisely" width="160" height="160" />
</p>

**English** | [中文](./README.zh-CN.md)

**Current version: 0.1.8** · **Latest release: [Download the latest version](https://github.com/wiselyman/TerminalWisely/releases/latest)**

**AI ops, a desktop-style remote Linux, and one Workbench for files.** Connect SSH hosts, work on the host as if it had a desktop, talk to AI on the same session, and open remote files for edit or preview without leaving the app.

[Download](https://github.com/wiselyman/TerminalWisely/releases) · [Build from source](./BUILD.md)

<p align="center">
  <img src="./docs/images/v015-01-hosts.png" alt="Figure 1 — Host directory" width="920" />
</p>
<p align="center"><em>Figure 1 — Home host directory: group saved SSH hosts and open one into its Desktop workspace.</em></p>

---

## Three pillars

| Pillar | What it means |
|--------|----------------|
| **AI** | Built-in models plus Cursor / Codex / Claude Code on the host you already connected. Approvals stay in the app. |
| **Desktop-style remote Linux** | The SSH workspace becomes a host desktop: Dock apps, floating windows, status bar. |
| **Workbench** | One window for remote (and local) multi-file edit and preview. |

---

## AI

Ask in plain language. The agent uses the **same** local or SSH session as your Terminal — no shadow login. Read-only checks can run on their own; writes need your approval. Stop anytime.

- **Home** — AI Local beside the local Terminal
- **SSH Host Desktop** — AI Linux on the connected host
- **Runtimes** — Built-in model profiles, or Cursor Agent / Codex / Claude Code when the CLI is installed
- **Models** — OpenAI-compatible APIs, Ollama, Anthropic-compatible gateways, Gemini

<p align="center">
  <img src="./docs/images/v002-02-model-picker.png" alt="Figure 2 — Model picker" width="420" />
</p>
<p align="center"><em>Figure 2 — Pick a configured model profile, or open Manage models…</em></p>

<p align="center">
  <img src="./docs/images/v002-03-agent-picker.png" alt="Figure 3 — Agent picker" width="420" />
</p>
<p align="center"><em>Figure 3 — Switch to Cursor, Codex, or Claude Code when the local CLI is ready.</em></p>

| You say | What happens |
|---------|----------------|
| “Find what’s eating disk” | `df` / `du` drill-down |
| “Who listens on 8080?” | Socket / process lookup; kill only after approval |
| “nginx 502” | Status, logs, upstream checks |

---

## Desktop-style remote Linux

Click a saved host. The workspace becomes that machine’s desktop. Sidebar and status bar stay; Dock apps open as floating windows with rounded corners. Leave and come back — windows stay where you left them.

**SSH Dock:** Files, Processes, Browser (host network, including `127.0.0.1`), Terminal, AI Linux, Port Forward (local, remote, dynamic SOCKS), Workbench.

**Home:** host directory launcher; Local Desktop is the first pinned tab with Terminal, AI Local, and Workbench (native Files / browser / process tools are not duplicated).

**Folder shortcuts:** right-click a folder in Files or Workbench and choose **Add to Desktop**. Each local or SSH desktop keeps its own shortcuts. An SSH desktop keeps them with that host across reconnects.

**Files list:** Name, Kind, and Date Last Opened. Click a header cell to sort. Reopen a directory or expand a folder again to list it again.

<p align="center">
  <img src="./docs/images/v015-04-desktop.jpg" alt="Figure 4 — Host desktop" width="920" />
</p>
<p align="center"><em>Figure 4 — Host desktop: Terminal and Workbench as floating apps on the connected Linux machine.</em></p>

Status bar shows host CPU, memory, load, disk I/O, and network.

---

## Workbench

Workbench (product id FileWisely) is the single file workspace on Home and SSH Desktops. Open several documents in one tab row; the tree follows the active file and can collapse.

**Edit** — text, Markdown (WYSIWYG + source), and common source files with syntax highlighting, find/replace, and autosave.

**Preview** — PDF, images, and Office (Word / Excel / PowerPoint). On an image, Previous image and Next image step through the other images in the same folder.

Local files use the Home filesystem; remote files use the SSH session you already have.

<p align="center">
  <img src="./docs/images/v015-02-workbench-edit.jpg" alt="Figure 5 — Workbench editing" width="920" />
</p>
<p align="center"><em>Figure 5 — Workbench: edit a remote shell script with tabs, tree, and run.</em></p>

<p align="center">
  <img src="./docs/images/v015-03-workbench-preview.jpg" alt="Figure 6 — Workbench preview" width="920" />
</p>
<p align="center"><em>Figure 6 — Workbench: preview a remote PDF in the same window as other open files.</em></p>

---

## Quick start

1. Add an SSH host and connect, or open Local Desktop from Home.
2. Optional: open AI → Built-in model, or Cursor / Codex / Claude Code.
3. For Built-in: Home → Settings (gear) → Models → add a model profile (Base URL + model id). The Agents tab detects Cursor / Codex / Claude CLIs and lets you pick an install folder for each.
4. Approve or reject any command marked as a system change.

---

## Download

Installers for **Windows**, **macOS** (Apple Silicon & Intel), and **Linux** (deb, rpm, AppImage; x86_64 & ARM64) are on the [Releases](https://github.com/wiselyman/TerminalWisely/releases) page.

The AI runtime ships inside the app. The first time you open AI, dependencies install in the background.

### macOS

If macOS says **“TerminalWisely” is damaged and can’t be opened**, Gatekeeper quarantined the download. Copy it to `/Applications`, then run:

```bash
xattr -cr /Applications/TerminalWisely.app
```

### Windows local Terminal

Local Desktop Terminal uses Windows PowerShell 5.1. Packages include Microsoft Coreutils for Windows (x64 / ARM64) for common Unix-style commands in that terminal process only — system PATH is unchanged.

---

## License

[MIT](./LICENSE)
