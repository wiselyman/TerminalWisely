import { describe, expect, it } from "vitest";
import { MAX_TEXT_PREVIEW_BYTES } from "./fileType";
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
    ["/opt/rv1126b-aarch64-toolchain.cmake", "editor"],
    ["/workspace/src/App.kt", "editor"],
    ["/workspace/docs/guide.mdx", "markdown"],
    ["/disk/system.img", "unsupported"],
  ] as const)("routes %s to %s", (path, expected) => {
    expect(fileWiselyViewForPath(path)).toBe(expected);
  });

  it("routes extensionless paths consistently with the existing file classifier", () => {
    expect(fileWiselyViewForPath("/workspace/README")).toBe("editor");
  });

  it("opens a small unknown extension as text and leaves a large one unsupported", () => {
    expect(fileWiselyViewForPath("/workspace/notes.toolchain", 120)).toBe("editor");
    expect(fileWiselyViewForPath("/disk/system.img", MAX_TEXT_PREVIEW_BYTES)).toBe("editor");
    expect(fileWiselyViewForPath("/disk/system.img", MAX_TEXT_PREVIEW_BYTES + 1)).toBe("unsupported");
    expect(fileWiselyViewForPath("/workspace/photo.png", 120)).toBe("preview");
    expect(fileWiselyCreateKind("/workspace/notes.toolchain")).toBe("reject");
  });

  it("opens books and office documents as previews even when the file is small", () => {
    expect(fileWiselyViewForPath("/books/guide.epub", 120)).toBe("preview");
    expect(fileWiselyViewForPath("/books/guide.mobi", 120)).toBe("preview");
    expect(fileWiselyViewForPath("/books/guide.azw", 120)).toBe("preview");
    expect(fileWiselyViewForPath("/books/guide.azw3", 120)).toBe("preview");
    expect(fileWiselyViewForPath("/docs/notes.docx", 120)).toBe("preview");
    expect(fileWiselyViewForPath("/docs/deck.pptx", 120)).toBe("preview");
    expect(fileWiselyViewForPath("/docs/sheet.xlsx", 120)).toBe("preview");
    expect(fileWiselyCreateKind("/books/guide.epub")).toBe("reject");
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
