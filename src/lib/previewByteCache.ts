import { clearPreviewPdfUrlsForTests, forgetPreviewPdfUrl } from "./previewPdfUrl";
import { forgetPreviewScroll } from "./previewScrollMemory";

const DEFAULT_MAX_ENTRIES = 4;
const DEFAULT_MAX_BYTES = 128 * 1024 * 1024;

const bytesByKey = new Map<string, ArrayBuffer>();
const pendingByKey = new Map<string, Promise<ArrayBuffer>>();
const closedKeys = new Set<string>();
const pinnedKeys = new Set<string>();
/** Most-recently used at the end. */
const lruOrder: string[] = [];

let maxEntries = DEFAULT_MAX_ENTRIES;
let maxBytes = DEFAULT_MAX_BYTES;

/** Host and document path. The same remote path on another desktop is a different document. */
export function previewByteCacheKey(hostKey: string, path: string): string {
  return `${hostKey}\0${path}`;
}

export function peekPreviewBytes(key: string): ArrayBuffer | null {
  return bytesByKey.get(key) ?? null;
}

export function configurePreviewByteCacheForTests(options: {
  maxEntries?: number;
  maxBytes?: number;
}): void {
  if (options.maxEntries != null) maxEntries = options.maxEntries;
  if (options.maxBytes != null) maxBytes = options.maxBytes;
}

export function resetPreviewByteCacheForTests(): void {
  bytesByKey.clear();
  pendingByKey.clear();
  closedKeys.clear();
  pinnedKeys.clear();
  lruOrder.length = 0;
  maxEntries = DEFAULT_MAX_ENTRIES;
  maxBytes = DEFAULT_MAX_BYTES;
  clearPreviewPdfUrlsForTests();
}

/** Test / gate readout: retained preview bytes after multi-tab traffic. */
export function previewByteCacheStatsForTests(): {
  entries: number;
  bytes: number;
  pinned: number;
  maxEntries: number;
  maxBytes: number;
} {
  return {
    entries: bytesByKey.size,
    bytes: totalBytes(),
    pinned: pinnedKeys.size,
    maxEntries,
    maxBytes,
  };
}

function touchKey(key: string): void {
  const at = lruOrder.indexOf(key);
  if (at >= 0) lruOrder.splice(at, 1);
  lruOrder.push(key);
}

function totalBytes(): number {
  let sum = 0;
  for (const bytes of bytesByKey.values()) sum += bytes.byteLength;
  return sum;
}

function evictIfNeeded(): void {
  while (
    (bytesByKey.size > maxEntries || totalBytes() > maxBytes)
    && lruOrder.length > 0
  ) {
    const coldest = lruOrder.find((key) => !pinnedKeys.has(key) && bytesByKey.has(key));
    if (!coldest) break;
    const at = lruOrder.indexOf(coldest);
    if (at >= 0) lruOrder.splice(at, 1);
    bytesByKey.delete(coldest);
    forgetPreviewPdfUrl(coldest);
  }
}

export function pinPreviewKey(key: string): void {
  pinnedKeys.add(key);
}

export function unpinPreviewKey(key: string): void {
  pinnedKeys.delete(key);
  evictIfNeeded();
}

/** Tear down a rendered viewer. Inactive tabs must not park DOM. */
export function destroyPreviewSurface(node: HTMLElement): void {
  node.dispatchEvent(new Event("filewisely-office-destroy"));
  node.remove();
}

/** Read once while hot. Cold keys after LRU eviction call `read` again. */
export async function loadPreviewBytes(key: string, read: () => Promise<ArrayBuffer>): Promise<ArrayBuffer> {
  closedKeys.delete(key);
  const hit = bytesByKey.get(key);
  if (hit) {
    touchKey(key);
    return hit;
  }
  const pending = pendingByKey.get(key);
  if (pending) return pending;
  const job = read().then((bytes) => {
    const copy = bytes.slice(0);
    pendingByKey.delete(key);
    if (closedKeys.has(key)) return copy;
    bytesByKey.set(key, copy);
    touchKey(key);
    evictIfNeeded();
    return copy;
  }, (error: unknown) => {
    pendingByKey.delete(key);
    throw error;
  });
  pendingByKey.set(key, job);
  return job;
}

export function closePreviewSession(key: string): void {
  closedKeys.add(key);
  bytesByKey.delete(key);
  pendingByKey.delete(key);
  pinnedKeys.delete(key);
  const at = lruOrder.indexOf(key);
  if (at >= 0) lruOrder.splice(at, 1);
  forgetPreviewScroll(key);
  forgetPreviewPdfUrl(key);
}
