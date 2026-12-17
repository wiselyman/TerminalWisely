/**
 * Icons for workspace chrome. Paths from Lucide Static v0.468.0 (ISC) unless noted.
 * Stroke kept at 1.5 for a finer Cursor-like weight (Lucide default is 2).
 */

const iconProps = {
  width: 16,
  height: 16,
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
};

/** lucide: table-properties — 任务/进程表 */
export function TaskManagerIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path d="M15 3v18" />
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M21 9H3" />
      <path d="M21 15H3" />
    </svg>
  );
}

/** lucide: search — 查找 */
export function FindInFilesIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

/** lucide: server — 服务器资源 */
export function SystemInfoIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <rect width="20" height="8" x="2" y="2" rx="2" ry="2" />
      <rect width="20" height="8" x="2" y="14" rx="2" ry="2" />
      <line x1="6" x2="6.01" y1="6" y2="6" />
      <line x1="6" x2="6.01" y1="18" y2="18" />
    </svg>
  );
}

/** lucide: square-terminal — SSH / 终端连接 */
export function TerminalIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path d="m7 11 2-2-2-2" />
      <path d="M11 13h4" />
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
    </svg>
  );
}

/** lucide: book-open — 命令导航（手册/向导，非终端） */
export function CommandNavigatorIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
    </svg>
  );
}

/** lucide: message-square — AI Agent sidebar tool */
export function AiEngineerIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

/** Four-point sparkle for the AI dock tiles. Single star from lucide sparkles. */
export function AiSparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path
        d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

/** lucide: folder — local files */
export function LocalFilesIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

/** lucide: notebook-pen — MarkWisely Markdown editor */
export function MarkWiselyIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10" />
      <path d="M8 7h5M8 11h4M8 15h2" />
      <path d="m16 15 4-4 2 2-4 4-3 1z" />
    </svg>
  );
}

/** Text document editor. */
export function EditorWiselyIcon() {
  return <svg viewBox="0 0 24 24" {...iconProps} strokeWidth={1.8}><path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 12h8M8 16h8"/></svg>;
}

/** Stacked documents — multi-format workbench, not a sidebar/collapse mark. */
export function FileWiselyIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <rect x="7" y="2" width="12" height="15" rx="2" />
      <rect x="3" y="6" width="12" height="15" rx="2" />
      <path d="M6 11h6M6 14h6M6 17h4" />
    </svg>
  );
}

/** lucide: monitor — host workspace / this computer */
export function HostWorkspaceIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M12 16v4" />
      <path d="M8 20h8" />
    </svg>
  );
}

/** lucide: terminal — host desktop terminal app */
export function TerminalAppIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" x2="20" y1="19" y2="19" />
    </svg>
  );
}

/** lucide: arrow-right-left — local port forward */
export function PortForwardIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path d="m16 3 4 4-4 4" />
      <path d="M20 7H4" />
      <path d="m8 21-4-4 4-4" />
      <path d="M4 17h16" />
    </svg>
  );
}

/** lucide: globe — host browser via SSH SOCKS */
export function HostBrowserIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14 14 0 0 1 0 18" />
      <path d="M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}

/** lucide: plus — 新对话 */
export function NewChatIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

/** lucide: history — 历史会话 */
export function ChatHistoryIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l4 2" />
    </svg>
  );
}

/**
 * Cursor-style left sidebar toggle (fig.3): frame + filled left rail.
 * Not a Lucide paste — matches Cursor’s panel affordance.
 */
export function PanelLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <rect
        width="5"
        height="14"
        x="5.5"
        y="5"
        rx="0.5"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

/** lucide: panel-right — 右侧面板收起（Cursor 同形） */
export function PanelRightIcon() {
  return (
    <svg viewBox="0 0 24 24" {...iconProps}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M15 3v18" />
    </svg>
  );
}
