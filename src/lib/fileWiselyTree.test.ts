import { describe, expect, it } from "vitest";
import {
  TREE_DEFAULT_WIDTH,
  TREE_MIN_WIDTH,
  chooseTreeRoot,
  clampTreeWidth,
  directoryNamesBetween,
  isSameOrDescendantPath,
  sortTreeEntries,
  treeFolderName,
  treeRootForActivePath,
} from "./fileWiselyTree";

describe("treeFolderName", () => {
  it("names a folder by its last path segment", () => {
    expect(treeFolderName("/Users/me/project")).toBe("project");
    expect(treeFolderName("/Users/me/project/")).toBe("project");
    expect(treeFolderName("C:\\Users\\me\\Notes")).toBe("Notes");
  });

  it("keeps the whole path for a filesystem root", () => {
    expect(treeFolderName("/")).toBe("/");
    expect(treeFolderName("C:\\")).toBe("C:\\");
  });
});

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

describe("clampTreeWidth", () => {
  it("keeps the tree between its minimum width and 60% of the workspace", () => {
    expect(clampTreeWidth(100, 1000)).toBe(TREE_MIN_WIDTH);
    expect(clampTreeWidth(320, 1000)).toBe(320);
    expect(clampTreeWidth(900, 1000)).toBe(600);
  });

  it("never drops below the minimum width in a narrow workspace", () => {
    expect(clampTreeWidth(500, 200)).toBe(TREE_MIN_WIDTH);
  });

  it("falls back to the default width for unusable values", () => {
    expect(clampTreeWidth(Number.NaN, 1000)).toBe(TREE_DEFAULT_WIDTH);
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
