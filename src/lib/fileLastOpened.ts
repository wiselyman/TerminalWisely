import type { LocalFsEntry } from "../types";

const STORAGE_KEY = "tw.files.last-opened";

type OpenedMap = Record<string, Record<string, number>>;

function loadOpened(): OpenedMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as OpenedMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveOpened(map: OpenedMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Open times stay unused when storage is unavailable.
  }
}

export function recordFileOpened(targetKey: string, path: string, atMs: number) {
  const map = loadOpened();
  map[targetKey] = { ...(map[targetKey] ?? {}), [path]: atMs };
  saveOpened(map);
}

export function readFileOpened(targetKey: string, path: string): number | null {
  const value = loadOpened()[targetKey]?.[path];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function displayOpenedMs(
  targetKey: string,
  entry: Pick<LocalFsEntry, "path" | "modified_ms">,
): number | null {
  return readFileOpened(targetKey, entry.path) ?? entry.modified_ms ?? null;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function sameLocalDay(left: Date, right: Date): boolean {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate();
}

export function formatOpenedDate(
  ms: number | null | undefined,
  locale: string,
  nowMs = Date.now(),
): string {
  if (ms == null || !Number.isFinite(ms)) return "—";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "—";
  if (locale.toLowerCase().startsWith("zh")) {
    const yesterday = new Date(nowMs);
    yesterday.setDate(yesterday.getDate() - 1);
    const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    if (sameLocalDay(date, yesterday)) return `昨天 ${time}`;
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${time}`;
  }
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
