import type { LocalEntryKind } from "../types";
import { FileTypeIcon } from "./FileTypeIcon";

const entryIconProps = {
  width: 18,
  height: 18,
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
};

const toolIconProps = {
  width: 15,
  height: 15,
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
};

export function LocalFsFolderIcon() {
  return (
    <svg viewBox="0 0 24 24" {...entryIconProps} className="local-fs-entry-icon is-folder">
      <path
        d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function LocalFsEntryIcon({
  kind,
  name,
}: {
  kind: LocalEntryKind;
  name: string;
}) {
  if (kind === "directory") return <LocalFsFolderIcon />;
  return <FileTypeIcon name={name} />;
}

export function LocalFsBackIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </svg>
  );
}

export function LocalFsUpIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <path d="M12 19V5" />
      <path d="m5 12 7-7 7 7" />
    </svg>
  );
}

export function LocalFsChevronUpIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <path d="m18 15-6-6-6 6" />
    </svg>
  );
}

export function LocalFsHomeIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}

export function LocalFsRefreshIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  );
}

/** Jump to terminal cwd — Lucide locate-fixed. */
export function LocalFsCwdIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <line x1="2" x2="5" y1="12" y2="12" />
      <line x1="19" x2="22" y1="12" y2="12" />
      <line x1="12" x2="12" y1="2" y2="5" />
      <line x1="12" x2="12" y1="19" y2="22" />
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function LocalFsHiddenIcon({ show }: { show?: boolean }) {
  if (show) {
    return (
      <svg viewBox="0 0 24 24" {...toolIconProps}>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499A10.785 10.785 0 0 1 12 19c-6.5 0-10-7-10-7a15.355 15.355 0 0 1 3.041-3.818" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

export function LocalFsSettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** List view toggle — Lucide list. */
export function LocalFsViewListIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <line x1="8" x2="21" y1="6" y2="6" />
      <line x1="8" x2="21" y1="12" y2="12" />
      <line x1="8" x2="21" y1="18" y2="18" />
      <line x1="3" x2="3.01" y1="6" y2="6" />
      <line x1="3" x2="3.01" y1="12" y2="12" />
      <line x1="3" x2="3.01" y1="18" y2="18" />
    </svg>
  );
}

/** Grid view toggle — Lucide layout-grid. */
export function LocalFsViewGridIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps}>
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </svg>
  );
}

export function LocalFsChevronRightIcon() {
  return (
    <svg viewBox="0 0 24 24" {...toolIconProps} className="local-fs-crumb-sep-icon">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

/** Tree expand/collapse chevron */
export function LocalFsTreeChevronIcon({ expanded }: { expanded?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={14}
      height={14}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`local-fs-tree-chevron${expanded ? " is-expanded" : ""}`}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
