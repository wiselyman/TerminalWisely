export type FileWiselyRecent = { path: string; lastOpened: number };

/** One entry per path, newest open first. A path kept in both lists uses the later time. */
export function mergeFileWiselyRecents(markdown: readonly FileWiselyRecent[], editor: readonly FileWiselyRecent[]): FileWiselyRecent[] {
  const byPath = new Map<string, FileWiselyRecent>();
  for (const recent of [...markdown, ...editor]) {
    const existing = byPath.get(recent.path);
    if (!existing || recent.lastOpened > existing.lastOpened) byPath.set(recent.path, recent);
  }
  return [...byPath.values()].sort((left, right) => right.lastOpened - left.lastOpened || left.path.localeCompare(right.path));
}
