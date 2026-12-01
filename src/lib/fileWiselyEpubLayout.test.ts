import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/components/desktop/FileWiselyWindow.css"), "utf8");

describe("FileWisely EPUB layout", () => {
  it("lets the EPUB reader fill the content area instead of stopping above the dock", () => {
    expect(css).toMatch(/\.filewisely-content \.ofv-epub-reader\s*\{[^}]*max-height:\s*none/);
    expect(css).toMatch(/\.filewisely-content \.ofv-epub-reader\s*\{[^}]*height:\s*100%/);
  });
});
