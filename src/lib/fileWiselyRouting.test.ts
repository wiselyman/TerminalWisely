import { describe, expect, it } from "vitest";
import { fileWiselyCreateKind, fileWiselyViewForPath } from "./fileWiselyRouting";

describe("fileWiselyViewForPath", () => {
  it.each([
    ["/workspace/README.md", "markdown"],
    ["/workspace/notes.MARKDOWN", "markdown"],
    ["/workspace/src/App.tsx", "editor"],
    ["/workspace/config.yaml", "editor"],
    ["/workspace/manual.pdf", "preview"],
    ["/workspace/image.PNG", "preview"],
    ["/workspace/archive.unknown", "unsupported"],
  ] as const)("routes %s to %s", (path, expected) => {
    expect(fileWiselyViewForPath(path)).toBe(expected);
  });

  it("routes extensionless paths consistently with the existing file classifier", () => {
    expect(fileWiselyViewForPath("/workspace/README")).toBe("editor");
  });

  it("creates Markdown as Markdown and common source names as text files", () => {
    expect(fileWiselyCreateKind("/workspace/notes.md")).toBe("markdown");
    expect(fileWiselyCreateKind("/workspace/untitled.txt")).toBe("editor");
    expect(fileWiselyCreateKind("/workspace/main.cpp")).toBe("editor");
    expect(fileWiselyCreateKind("/workspace/app.py")).toBe("editor");
    expect(fileWiselyCreateKind("/workspace/photo.png")).toBe("reject");
    expect(fileWiselyCreateKind("/workspace/manual.pdf")).toBe("reject");
  });
});
