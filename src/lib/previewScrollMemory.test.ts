/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import {
  clearPreviewScrollMemoryForTests,
  findPreviewScrollHost,
  forgetPreviewScroll,
  rememberPreviewScroll,
  takePreviewScroll,
} from "./previewScrollMemory";

afterEach(() => {
  clearPreviewScrollMemoryForTests();
});

describe("preview scroll memory", () => {
  it("remembers and returns the last scroll offset for a preview key", () => {
    rememberPreviewScroll("local\0/a.docx", { top: 120, left: 0 });
    expect(takePreviewScroll("local\0/a.docx")).toEqual({ top: 120, left: 0 });
    expect(takePreviewScroll("local\0/a.docx")).toBeNull();
  });

  it("forgets a key when the preview session closes", () => {
    rememberPreviewScroll("ssh:1\0/b.xlsx", { top: 40, left: 8 });
    forgetPreviewScroll("ssh:1\0/b.xlsx");
    expect(takePreviewScroll("ssh:1\0/b.xlsx")).toBeNull();
  });

  it("finds word, sheet, and pdf scroll hosts inside a preview frame", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div class="filewisely-word-scroll ofv-viewport"></div>
    `;
    expect(findPreviewScrollHost(root)?.className).toContain("filewisely-word-scroll");

    root.innerHTML = `<div class="filewisely-office-host filewisely-sheet"></div>`;
    expect(findPreviewScrollHost(root)?.classList.contains("filewisely-sheet")).toBe(true);

    root.innerHTML = `<div class="filewisely-reading-memory"><iframe class="preview-native-pdf"></iframe></div>`;
    expect(findPreviewScrollHost(root)?.classList.contains("filewisely-reading-memory")).toBe(true);
  });
});
