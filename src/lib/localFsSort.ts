import type { LocalFsEntry } from "../types";
import { fileListKindLabel } from "./fileListKind";

export type LocalFsSortField = "name" | "kind" | "opened";
export type LocalFsSort = { field: LocalFsSortField; direction: "asc" | "desc" };

const nameCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function sortLocalFsEntries(
  entries: LocalFsEntry[],
  sort: LocalFsSort | null,
  openedMs?: (entry: LocalFsEntry) => number | null,
  locale = "en",
): LocalFsEntry[] {
  if (!sort) return entries;
  const direction = sort.direction === "asc" ? 1 : -1;
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      if (a.entry.kind !== b.entry.kind) return a.entry.kind === "directory" ? -1 : 1;
      const aValue = sort.field === "name"
        ? a.entry.name
        : sort.field === "kind"
          ? fileListKindLabel(a.entry, locale)
          : (openedMs ? openedMs(a.entry) : a.entry.modified_ms ?? null);
      const bValue = sort.field === "name"
        ? b.entry.name
        : sort.field === "kind"
          ? fileListKindLabel(b.entry, locale)
          : (openedMs ? openedMs(b.entry) : b.entry.modified_ms ?? null);
      const aMissing = aValue == null;
      const bMissing = bValue == null;
      if (aMissing !== bMissing) return aMissing ? 1 : -1;
      if (aMissing && bMissing) {
        const byName = nameCollator.compare(a.entry.name, b.entry.name);
        return byName === 0 ? a.index - b.index : byName;
      }
      const compared = typeof aValue === "string"
        ? nameCollator.compare(aValue, bValue as string)
        : (aValue as number) - (bValue as number);
      if (compared !== 0) return compared * direction;
      const byName = nameCollator.compare(a.entry.name, b.entry.name);
      return byName === 0 ? a.index - b.index : byName;
    })
    .map(({ entry }) => entry);
}
