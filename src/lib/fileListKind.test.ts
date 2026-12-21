import { describe, expect, it } from "vitest";
import { fileListKindLabel } from "./fileListKind";

describe("fileListKindLabel", () => {
  it("labels a folder and a pdf", () => {
    expect(fileListKindLabel({ name: "Docs", path: "/Docs", kind: "directory" }, "zh-CN")).toBe("文件夹");
    expect(fileListKindLabel({ name: "a.pdf", path: "/a.pdf", kind: "file" }, "zh-CN")).toBe("PDF 文档");
  });

  it("labels images, unknown extensions, and extensionless files", () => {
    expect(fileListKindLabel({ name: "shot.png", path: "/shot.png", kind: "file" }, "en")).toBe("PNG image");
    expect(fileListKindLabel({ name: "a.pdf", path: "/a.pdf", kind: "file" }, "en")).toBe("PDF document");
    expect(fileListKindLabel({ name: "Docs", path: "/Docs", kind: "directory" }, "en")).toBe("Folder");
    expect(fileListKindLabel({ name: "blob.xyz", path: "/blob.xyz", kind: "file" }, "zh-CN")).toBe("XYZ 文件");
    expect(fileListKindLabel({ name: "blob.xyz", path: "/blob.xyz", kind: "file" }, "en")).toBe("XYZ file");
    expect(fileListKindLabel({ name: "README", path: "/README", kind: "file" }, "zh-CN")).toBe("文件");
    expect(fileListKindLabel({ name: "README", path: "/README", kind: "file" }, "en")).toBe("File");
  });
});
