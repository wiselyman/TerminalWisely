import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_BINARY_PREVIEW_BYTES, isBinaryPreviewTooLarge } from "./fileWiselyPreviewLimit";

describe("isBinaryPreviewTooLarge", () => {
  it("rejects oversized archives and other binary preview kinds", () => {
    expect(isBinaryPreviewTooLarge("/a/dataset.tar.gz", MAX_BINARY_PREVIEW_BYTES + 1)).toBe(true);
    expect(isBinaryPreviewTooLarge("/a/bundle.zip", 23 * 1024 * 1024 * 1024)).toBe(true);
    expect(isBinaryPreviewTooLarge("/a/manual.pdf", MAX_BINARY_PREVIEW_BYTES + 1)).toBe(true);
  });

  it("allows small binaries and ignores text/unknown sizes", () => {
    expect(isBinaryPreviewTooLarge("/a/dataset.tar.gz", MAX_BINARY_PREVIEW_BYTES)).toBe(false);
    expect(isBinaryPreviewTooLarge("/a/notes.txt", MAX_BINARY_PREVIEW_BYTES + 1)).toBe(false);
    expect(isBinaryPreviewTooLarge("/a/dataset.tar.gz", null)).toBe(false);
  });
});

describe("Workbench oversized preview wiring", () => {
  const root = resolve(import.meta.dirname, "../..");

  it("keeps TOO_LARGE on the preview tab and probes size before openPreview", () => {
    const store = readFileSync(resolve(root, "src/stores/previewStore.ts"), "utf8");
    const windowSource = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.tsx"), "utf8");
    const preview = readFileSync(resolve(root, "src/components/desktop/FileWiselyDocumentPreview.tsx"), "utf8");
    expect(store).toContain("isBinaryPreviewTooLarge");
    expect(store).toMatch(/ERR_PREVIEW_TOO_LARGE[\s\S]*loading:\s*false[\s\S]*error:/);
    expect(store.replace(/\s+/g, " ")).not.toMatch(
      /rejectPreview[\s\S]{0,120}ERR_PREVIEW_TOO_LARGE[\s\S]{0,200}tabs\.filter/,
    );
    expect(windowSource).toContain("isBinaryPreviewTooLarge");
    expect(windowSource).toContain("probeFileWiselyBytes");
    expect(preview).toContain("isBinaryPreviewTooLarge");
    expect(preview).toContain("ERR_PREVIEW_TOO_LARGE");
  });
});
