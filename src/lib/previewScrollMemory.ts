export type PreviewScrollOffset = { top: number; left: number };

const scrollByKey = new Map<string, PreviewScrollOffset>();

export function clearPreviewScrollMemoryForTests(): void {
  scrollByKey.clear();
}

export function rememberPreviewScroll(key: string, offset: PreviewScrollOffset): void {
  scrollByKey.set(key, { top: offset.top, left: offset.left });
}

/** Consume the in-session offset once so a later cold remount falls back to stored reading progress. */
export function takePreviewScroll(key: string): PreviewScrollOffset | null {
  const offset = scrollByKey.get(key) ?? null;
  if (offset) scrollByKey.delete(key);
  return offset;
}

export function forgetPreviewScroll(key: string): void {
  scrollByKey.delete(key);
}

/** Prefer the real document scroller; fall back to the reading frame for native PDF. */
export function findPreviewScrollHost(root: ParentNode): HTMLElement | null {
  return (
    root.querySelector<HTMLElement>(".filewisely-word-scroll, .ofv-viewport")
    ?? root.querySelector<HTMLElement>(".filewisely-office-host.filewisely-sheet, .filewisely-sheet")
    ?? (root instanceof HTMLElement && root.classList.contains("filewisely-reading-memory")
      ? root
      : root.querySelector<HTMLElement>(".filewisely-reading-memory"))
  );
}

export function capturePreviewScroll(root: ParentNode): PreviewScrollOffset | null {
  const host = findPreviewScrollHost(root);
  if (!host) return null;
  return { top: host.scrollTop, left: host.scrollLeft };
}

export function applyPreviewScroll(root: ParentNode, offset: PreviewScrollOffset): boolean {
  const host = findPreviewScrollHost(root);
  if (!host) return false;
  host.scrollTop = offset.top;
  host.scrollLeft = offset.left;
  return true;
}
