import { extensionOfPath, previewKindFromExtension } from "./fileType";

const STORAGE_KEY = "filewisely.reading-progress.v1";
const SAVE_DELAY_MS = 500;

const WORD_EXTENSIONS = new Set(["doc", "docx", "odt", "rtf", "wps"]);
const SLIDE_EXTENSIONS = new Set(["ppt", "pptx", "odp"]);
const SHEET_EXTENSIONS = new Set(["xls", "xlsx", "ods"]);

export type ReadingSurface = "pdf" | "book" | "word" | "slides" | "sheet";

export type ReadingPlace =
  | { surface: "pdf"; page: number }
  | { surface: "book"; chapter: number }
  | { surface: "word"; ratio: number }
  | { surface: "slides"; slide: number }
  | { surface: "sheet"; sheet: number };

export interface ReadingStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const pendingSaves = new Map<string, ReturnType<typeof setTimeout>>();

export function readingSurfaceForPath(path: string): ReadingSurface | null {
  const kind = previewKindFromExtension(extensionOfPath(path));
  if (kind === "pdf") return "pdf";
  if (kind === "book") return "book";
  const extension = extensionOfPath(path);
  if (WORD_EXTENSIONS.has(extension)) return "word";
  if (SLIDE_EXTENSIONS.has(extension)) return "slides";
  if (SHEET_EXTENSIONS.has(extension)) return "sheet";
  return null;
}

export function readStoredReadingProgress(storage: ReadingStorage, hostKey: string, path: string): ReadingPlace | null {
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return normalizePlace((parsed as Record<string, unknown>)[progressId(hostKey, path)]);
  } catch {
    return null;
  }
}

export function writeStoredReadingProgress(storage: ReadingStorage, hostKey: string, path: string, place: ReadingPlace): void {
  const normalized = normalizePlace(place);
  if (!normalized) return;
  const current = readMap(storage);
  current[progressId(hostKey, path)] = normalized;
  storage.setItem(STORAGE_KEY, JSON.stringify(current));
}

export function scheduleReadingProgress(
  storage: ReadingStorage,
  hostKey: string,
  path: string,
  place: ReadingPlace,
  delay = SAVE_DELAY_MS,
): void {
  const id = progressId(hostKey, path);
  const existing = pendingSaves.get(id);
  if (existing) clearTimeout(existing);
  pendingSaves.set(id, setTimeout(() => {
    pendingSaves.delete(id);
    writeStoredReadingProgress(storage, hostKey, path, place);
  }, delay));
}

export function flushReadingProgress(storage: ReadingStorage, hostKey: string, path: string, place: ReadingPlace): void {
  const id = progressId(hostKey, path);
  const existing = pendingSaves.get(id);
  if (existing) clearTimeout(existing);
  pendingSaves.delete(id);
  writeStoredReadingProgress(storage, hostKey, path, place);
}

function progressId(hostKey: string, path: string): string {
  return JSON.stringify([hostKey, path]);
}

function readMap(storage: ReadingStorage): Record<string, ReadingPlace> {
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const entries = Object.entries(parsed as Record<string, unknown>).flatMap(([key, value]) => {
      const place = normalizePlace(value);
      return place ? [[key, place] as const] : [];
    });
    return Object.fromEntries(entries);
  } catch {
    return {};
  }
}

function normalizePlace(value: unknown): ReadingPlace | null {
  if (!value || typeof value !== "object") return null;
  const place = value as { surface?: unknown; page?: unknown; chapter?: unknown; ratio?: unknown; slide?: unknown; sheet?: unknown };
  if (place.surface === "pdf" && typeof place.page === "number" && place.page >= 1) return { surface: "pdf", page: Math.floor(place.page) };
  if (place.surface === "book" && typeof place.chapter === "number" && place.chapter >= 0) return { surface: "book", chapter: Math.floor(place.chapter) };
  if (place.surface === "word" && typeof place.ratio === "number" && place.ratio >= 0 && place.ratio <= 1) return { surface: "word", ratio: place.ratio };
  if (place.surface === "slides" && typeof place.slide === "number" && place.slide >= 0) return { surface: "slides", slide: Math.floor(place.slide) };
  if (place.surface === "sheet" && typeof place.sheet === "number" && place.sheet >= 0) return { surface: "sheet", sheet: Math.floor(place.sheet) };
  return null;
}
