import { describe, expect, it } from "vitest";
import { mergeFileWiselyRecents } from "./fileWiselyRecents";

describe("mergeFileWiselyRecents", () => {
  it("orders text and Markdown files by the latest open time", () => {
    expect(mergeFileWiselyRecents(
      [{ path: "/notes/guide.md", lastOpened: 20 }],
      [{ path: "/notes/main.ts", lastOpened: 30 }, { path: "/notes/old.txt", lastOpened: 10 }],
    )).toEqual([
      { path: "/notes/main.ts", lastOpened: 30 },
      { path: "/notes/guide.md", lastOpened: 20 },
      { path: "/notes/old.txt", lastOpened: 10 },
    ]);
  });

  it("keeps one entry for a path and uses its newer time", () => {
    expect(mergeFileWiselyRecents(
      [{ path: "/notes/guide.md", lastOpened: 40 }],
      [{ path: "/notes/guide.md", lastOpened: 15 }],
    )).toEqual([{ path: "/notes/guide.md", lastOpened: 40 }]);
  });
});
