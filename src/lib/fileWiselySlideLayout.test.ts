import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const css = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.css"), "utf8");
const windowSource = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.tsx"), "utf8");
const previewSource = readFileSync(resolve(root, "src/components/desktop/FileWiselyDocumentPreview.tsx"), "utf8");

const stageRule = /\.filewisely-content \.filewisely-slides \.filewisely-pptx\s*\{[^}]*\}/;
const keptSource = readFileSync(resolve(root, "src/components/desktop/FileWiselyKeptPreviews.tsx"), "utf8");

describe("FileWisely slide stage", () => {
  it("fills the content area and centers the current slide or page", () => {
    const stage = css.match(stageRule)?.[0] ?? "";
    expect(stage).toMatch(/height:\s*100%/);
    expect(stage).toMatch(/max-height:\s*none/);
    expect(css).toMatch(/\.filewisely-word-scroll\s*\{[^}]*justify-content:\s*safe center/);
    expect(css).toMatch(/\.filewisely-word-scroll\s*\{[^}]*align-items:\s*center/);
    expect(css).toMatch(/\.filewisely-word-scroll\s*\{[^}]*height:\s*100%/);
    expect(css).not.toMatch(/\.filewisely-slides[^{]*\{[^}]*width:\s*min\(960px/);
    expect(css).not.toMatch(/\.filewisely-word[^{]*docx[^{]*img[^{]*\{[^}]*max-width:\s*100%/);
    expect(css).toMatch(/\.filewisely-sheet \.vue-office-excel,\s*\.filewisely-sheet \.vue-office-excel-main,\s*\.filewisely-sheet \.x-spreadsheet\s*\{[^}]*height:\s*100%/);
  });

  it("renders only the active preview and does not special-case a file name", () => {
    expect(windowSource).toContain("FileWiselyKeptPreviews");
    expect(windowSource).not.toContain('view === "preview" && activePath ? <FileWiselyDocumentPreview');
    expect(keptSource).toContain("mount.visible");
    expect(keptSource).not.toContain("is-hidden");
    expect(previewSource).toContain("if (!shown) return null");
    expect(previewSource).toContain("officePackageKind");
    expect(previewSource).toContain("filewisely-slides");
    expect(previewSource).toContain("useOfficeSlideContain");
    expect(windowSource).not.toMatch(/docx|pptx|ppt\b/);
    expect(previewSource).not.toMatch(/=== "docx"|=== "pptx"|=== "ppt"/);
  });
});
