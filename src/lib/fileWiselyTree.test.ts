import { describe, expect, it } from "vitest";
import {
  chooseTreeRoot,
  directoryNamesBetween,
  isSameOrDescendantPath,
  sortTreeEntries,
  treeRootForActivePath,
} from "./fileWiselyTree";

describe("treeRootForActivePath", () => {
  const roots = ["/Users/me", "/"];

  it("keeps the current root while the active file stays inside it", () => {
    expect(treeRootForActivePath("/Users/me", roots, "/Users/me/project/src/app.ts")).toBe("/Users/me");
    expect(treeRootForActivePath("/Users/me/project", roots, "/Users/me/project/README.md")).toBe("/Users/me/project");
  });

  it("keeps the current root when no file is active", () => {
    expect(treeRootForActivePath("/Users/me/project", roots, null)).toBe("/Users/me/project");
  });

  it("moves to the longest matching root when the active file leaves the current root", () => {
    expect(treeRootForActivePath("/Users/me/project", roots, "/Users/me/other/notes.md")).toBe("/Users/me");
    expect(treeRootForActivePath("/Users/me", roots, "/etc/hosts")).toBe("/");
  });

  it("starts at the first root without a current root or active file", () => {
    expect(treeRootForActivePath(null, roots, null)).toBe("/Users/me");
  });

  it("returns null when there is nothing to choose from", () => {
    expect(treeRootForActivePath(null, [], null)).toBeNull();
  });
});

describe("chooseTreeRoot", () => {
  it("falls back to the parent folder when no root contains the file", () => {
    expect(chooseTreeRoot(["C:\\Users\\me"], "D:\\data\\report.txt")).toBe("D:\\data");
  });
});

describe("directoryNamesBetween", () => {
  it("lists the folders between the root and the file", () => {
    expect(directoryNamesBetween("/home/e2e", "/home/e2e/a/b/file.txt")).toEqual(["a", "b"]);
    expect(directoryNamesBetween("/", "/tmp/file.txt")).toEqual(["tmp"]);
  });

  it("returns null for files outside the root", () => {
    expect(directoryNamesBetween("/home/e2e", "/var/log/app.log")).toBeNull();
  });

  it("matches Windows paths case-insensitively across separators", () => {
    expect(directoryNamesBetween("C:\\Users\\Me", "c:/users/me/docs/a.txt")).toEqual(["docs"]);
  });
});

describe("isSameOrDescendantPath", () => {
  it("does not treat a sibling with a shared prefix as a descendant", () => {
    expect(isSameOrDescendantPath("/home/e2e-other/file", "/home/e2e")).toBe(false);
    expect(isSameOrDescendantPath("/home/e2e/file", "/home/e2e/")).toBe(true);
  });
});

describe("sortTreeEntries", () => {
  it("puts folders first, sorts names naturally, and drops non-file entries", () => {
    const entries = [
      { name: "file10.txt", path: "/r/file10.txt", kind: "file" as const },
      { name: "socket", path: "/r/socket", kind: "other" as const },
      { name: "file2.txt", path: "/r/file2.txt", kind: "file" as const },
      { name: "Zeta", path: "/r/Zeta", kind: "directory" as const },
      { name: "alpha", path: "/r/alpha", kind: "directory" as const },
    ];
    expect(sortTreeEntries(entries).map((entry) => entry.name)).toEqual(["alpha", "Zeta", "file2.txt", "file10.txt"]);
  });
});
