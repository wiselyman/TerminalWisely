const bytesByKey = new Map<string, ArrayBuffer>();
const pendingByKey = new Map<string, Promise<ArrayBuffer>>();
const parkedByKey = new Map<string, HTMLElement>();
const closedKeys = new Set<string>();

/** Host and document path. The same remote path on another desktop is a different document. */
export function previewByteCacheKey(hostKey: string, path: string): string {
  return `${hostKey}\0${path}`;
}

export function peekPreviewBytes(key: string): ArrayBuffer | null {
  return bytesByKey.get(key) ?? null;
}

export function resetPreviewByteCacheForTests(): void {
  bytesByKey.clear();
  pendingByKey.clear();
  parkedByKey.clear();
  closedKeys.clear();
}

/** Read once. Later calls return the same bytes and do not call `read` again. */
export async function loadPreviewBytes(key: string, read: () => Promise<ArrayBuffer>): Promise<ArrayBuffer> {
  closedKeys.delete(key);
  const hit = bytesByKey.get(key);
  if (hit) return hit;
  const pending = pendingByKey.get(key);
  if (pending) return pending;
  const job = read().then((bytes) => {
    const copy = bytes.slice(0);
    pendingByKey.delete(key);
    if (!closedKeys.has(key)) bytesByKey.set(key, copy);
    return copy;
  }, (error: unknown) => {
    pendingByKey.delete(key);
    throw error;
  });
  pendingByKey.set(key, job);
  return job;
}

/** Move a rendered viewer out of the document so a later visit can attach the same node. */
export function parkPreviewNode(key: string, node: HTMLElement): void {
  node.remove();
  if (closedKeys.has(key)) {
    node.dispatchEvent(new Event("filewisely-office-destroy"));
    return;
  }
  parkedByKey.set(key, node);
}

export function takeParkedPreviewNode(key: string): HTMLElement | null {
  const node = parkedByKey.get(key) ?? null;
  if (node) parkedByKey.delete(key);
  return node;
}

export function closePreviewSession(key: string): void {
  closedKeys.add(key);
  bytesByKey.delete(key);
  pendingByKey.delete(key);
  const parked = parkedByKey.get(key);
  parkedByKey.delete(key);
  parked?.dispatchEvent(new Event("filewisely-office-destroy"));
  parked?.remove();
}
