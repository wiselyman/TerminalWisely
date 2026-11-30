import { desktopTargetKey, type DesktopTarget } from "./desktopTarget";

const RECENTS_KEY = "editorwisely.recents.v1";
const RECENTS_LIMIT = 12;

export type EditorWiselyRecent = { path: string; lastOpened: number };

function storageKey(target: DesktopTarget) {
  return `${RECENTS_KEY}:${desktopTargetKey(target)}`;
}

function readStoredRecents(target: DesktopTarget): EditorWiselyRecent[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(target)) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.flatMap((item, index): EditorWiselyRecent[] => {
      if (typeof item === "string") return [{ path: item, lastOpened: -index }];
      if (!item || typeof item !== "object") return [];
      const record = item as { path?: unknown; lastOpened?: unknown };
      return typeof record.path === "string" && typeof record.lastOpened === "number"
        ? [{ path: record.path, lastOpened: record.lastOpened }]
        : [];
    }).slice(0, RECENTS_LIMIT);
  } catch {
    return [];
  }
}

export function readEditorWiselyRecentRecords(target: DesktopTarget): EditorWiselyRecent[] {
  return readStoredRecents(target);
}

export function readEditorWiselyRecents(target: DesktopTarget): string[] {
  return readStoredRecents(target).map((recent) => recent.path);
}

export function rememberEditorWiselyPath(target: DesktopTarget, path: string, lastOpened = Date.now()): string[] {
  const recent = [{ path, lastOpened }, ...readStoredRecents(target).filter((item) => item.path !== path)].slice(0, RECENTS_LIMIT);
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(storageKey(target), JSON.stringify(recent));
  } catch {
    // Recent paths improve navigation but are not required for editing.
  }
  return recent.map((item) => item.path);
}

export function editorWiselyDirectoryForPath(path: string | undefined): string | undefined {
  if (!path) return undefined;
  const separator = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  if (separator < 0) return undefined;
  if (separator === 0) return path.slice(0, 1);
  if (separator === 2 && /^[A-Za-z]:[\\/]/.test(path)) return path.slice(0, 3);
  return path.slice(0, separator);
}
