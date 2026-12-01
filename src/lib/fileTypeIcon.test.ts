import { describe, expect, it } from "vitest";
import { fileTypeIconBody, fileTypeIconName } from "./fileTypeIcon";

describe("standard file type icons", () => {
  it("uses the familiar icon for each common file type", () => {
    expect(fileTypeIconName("报告.docx")).toBe("file-type-word");
    expect(fileTypeIconName("briefing.pptx")).toBe("file-type-powerpoint");
    expect(fileTypeIconName("table.xlsx")).toBe("file-type-excel");
    expect(fileTypeIconName("build_book.py")).toBe("file-type-python");
    expect(fileTypeIconName("从零学机器人VLA.html")).toBe("file-type-html");
    expect(fileTypeIconName("SmolVLA-Guide.pdf")).toBe("file-type-pdf");
    expect(fileTypeIconName("bundle.zip")).toBe("file-type-zip");
    expect(fileTypeIconName("photo.png")).toBe("file-type-image");
    expect(fileTypeIconName("README.md")).toBe("file-type-readme");
    expect(fileTypeIconName("notes.txt")).toBe("file-type-text");
    expect(fileTypeIconName("Dockerfile")).toBe("file-type-docker");
    expect(fileTypeIconName("main.cpp")).toBe("file-type-cpp");
    expect(fileTypeIconName("query.sql")).toBe("file-type-sql");
    expect(fileTypeIconName("guide.epub")).toBe("file-type-epub");
    expect(fileTypeIconName("clip.mp4")).toBe("file-type-video");
    expect(fileTypeIconName("song.mp3")).toBe("file-type-audio");
    expect(fileTypeIconName("style.css")).toBe("file-type-css");
    expect(fileTypeIconName("tailwind.config.js")).toBe("file-type-tailwind");
    expect(fileTypeIconName("Makefile")).toBe("file-type-gnu");
    expect(fileTypeIconName(".gitignore")).toBe("file-type-git");
    expect(fileTypeIconName("mystery.qzx")).toBe("default-file");
  });

  it("keeps the drawn icon artwork for those names", () => {
    expect(fileTypeIconBody("file-type-word")).toContain("<path");
    expect(fileTypeIconBody("file-type-python")).toContain("<path");
    expect(fileTypeIconBody("file-type-pdf")).toContain("<path");
    expect(fileTypeIconBody("missing")).toContain("<path");
  });
});
