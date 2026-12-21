import { describe, expect, it } from "vitest";
import type { LocalFsEntry } from "../types";
import { sortLocalFsEntries, type LocalFsSort } from "./localFsSort";

const entries: LocalFsEntry[] = [
  { name: "zeta.txt", path: "/zeta.txt", kind: "file", size_bytes: 5, modified_ms: 20 },
  { name: "folder", path: "/folder", kind: "directory" },
  { name: "alpha.txt", path: "/alpha.txt", kind: "file", size_bytes: 1, modified_ms: 10 },
  { name: "unknown.txt", path: "/unknown.txt", kind: "file" },
  { name: "tie.txt", path: "/tie.txt", kind: "file", size_bytes: 5, modified_ms: 20 },
];

describe("sortLocalFsEntries", () => {
  it.each([
    [{ field: "name", direction: "asc" }, ["folder", "alpha.txt", "tie.txt", "unknown.txt", "zeta.txt"]],
    [{ field: "name", direction: "desc" }, ["folder", "zeta.txt", "unknown.txt", "tie.txt", "alpha.txt"]],
  ] satisfies [LocalFsSort, string[]][]) ("sorts by %o", (sort, expected) => {
    expect(sortLocalFsEntries(entries, sort).map((entry) => entry.name)).toEqual(expected);
  });

  it("sorts opened dates newest first and keeps folders first", () => {
    const opened = [
      { name: "folder", path: "/folder", kind: "directory" as const, modified_ms: 1 },
      { name: "older.txt", path: "/older.txt", kind: "file" as const, modified_ms: 10 },
      { name: "newer.txt", path: "/newer.txt", kind: "file" as const, modified_ms: 30 },
      { name: "undated.txt", path: "/undated.txt", kind: "file" as const },
    ];
    const openedMs = (entry: LocalFsEntry) => entry.modified_ms ?? null;
    expect(sortLocalFsEntries(opened, { field: "opened", direction: "desc" }, openedMs).map((entry) => entry.name))
      .toEqual(["folder", "newer.txt", "older.txt", "undated.txt"]);
  });

  it("sorts by kind label", () => {
    const mixed: LocalFsEntry[] = [
      { name: "b.txt", path: "/b.txt", kind: "file" },
      { name: "a.pdf", path: "/a.pdf", kind: "file" },
      { name: "folder", path: "/folder", kind: "directory" },
    ];
    expect(sortLocalFsEntries(mixed, { field: "kind", direction: "asc" }, undefined, "en").map((entry) => entry.name))
      .toEqual(["folder", "a.pdf", "b.txt"]);
  });

  it("returns the original ordering when no sort is selected", () => {
    expect(sortLocalFsEntries(entries, null)).toEqual(entries);
  });
});
