import { describe, expect, it } from "vitest";
import { neighborImagePath, siblingImagePaths } from "./fileWiselyImageNav";

describe("fileWisely image navigation", () => {
  it("walks only images in name order and stops at the ends", () => {
    const entries = [
      { name: "b.png", path: "/album/b.png", kind: "file" as const },
      { name: "note.txt", path: "/album/note.txt", kind: "file" as const },
      { name: "a.png", path: "/album/a.png", kind: "file" as const },
      { name: "nested", path: "/album/nested", kind: "directory" as const },
    ];
    expect(siblingImagePaths(entries, "/album/b.png")).toEqual(["/album/a.png", "/album/b.png"]);
    expect(neighborImagePath(["/album/a.png", "/album/b.png"], "/album/a.png", "prev")).toBeNull();
    expect(neighborImagePath(["/album/a.png", "/album/b.png"], "/album/a.png", "next")).toBe("/album/b.png");
  });
});
