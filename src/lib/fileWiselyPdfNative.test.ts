import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const preview = readFileSync(
  resolve(root, "src/components/desktop/FileWiselyDocumentPreview.tsx"),
  "utf8",
);
const native = readFileSync(
  resolve(root, "src/components/preview/NativePdfPreview.tsx"),
  "utf8",
);
const main = readFileSync(resolve(root, "src/main.tsx"), "utf8");

describe("FileWisely local PDF uses native engine", () => {
  it("routes pdf through NativePdfPreview with path-first paint and cached blob URLs", () => {
    expect(preview).toContain('import { NativePdfPreview } from "../preview/NativePdfPreview"');
    expect(preview).toMatch(/isPdf[\s\S]*NativePdfPreview/);
    expect(preview).toMatch(/<NativePdfPreview[\s\S]*cacheKey=\{cacheKey\}/);
    expect(preview).toMatch(/bytes=\{cached\.bytes\}/);
    expect(preview).toMatch(/if \(!shown && !isPdf\) return null/);
    expect(preview).toContain("PdfOpeningStatus");
    expect(preview.replace(/\s+/g, " ")).not.toMatch(
      /extension === "pdf"[\s\S]{0,200}OfvReadonlyPreview/,
    );
    expect(native).toContain("selectPdfSrcMode");
    expect(native).toContain("retainPreviewPdfUrl");
    expect(native).toContain("convertFileSrc");
    expect(native).toContain("pathLockRef");
    expect(native).toContain("application/pdf");
  });

  it("loads office/pdf bytes but opens zip and other OFV previews from path without requiring cached bytes", () => {
    expect(preview).toContain("officeNeedsBytes");
    expect(preview).toMatch(/officeNeedsBytes[\s\S]*loadBytes/);
    expect(preview).toMatch(/OfvReadonlyPreview[\s\S]*path=\{sourcePath\}/);
    expect(preview.replace(/\s+/g, " ")).not.toMatch(
      /else if \(!cached\.bytes\) body = cached\.error[\s\S]*OfvReadonlyPreview/,
    );
  });

  it("includes textPlugin so archive members can preview text like outer OFV kinds", () => {
    const ofv = readFileSync(resolve(root, "src/components/preview/OfvReadonlyPreview.tsx"), "utf8");
    expect(ofv).toContain("textPlugin");
    expect(ofv).toMatch(/textPlugin\(\)/);
    expect(ofv).toContain("archivePlugin");
  });


  it("activates preview tabs before awaiting remote open or size probes", () => {
    const windowSource = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.tsx"), "utf8");
    expect(windowSource).toContain("flushSync");
    expect(windowSource).toContain("openingPdfPath");
    expect(windowSource).toMatch(/flushSync\([\s\S]*activate\(/);
    expect(windowSource).toMatch(/activate\([\s\S]*await store\.openPreview|await store\.openPreview/);
  });

  it("defers PDF src resolution to useEffect so the first paint can show progress", () => {
    expect(native).toContain("useEffect");
    expect(native).not.toMatch(/useLayoutEffect\([\s\S]*convertFileSrc/);
    expect(native).toMatch(/useEffect\([\s\S]*convertFileSrc/);
    expect(native).toMatch(/useEffect\([\s\S]*retainPreviewPdfUrl/);
  });


  it("recovers once from Vite chunk preload failures in WKWebView", () => {
    expect(main).toContain("vite:preloadError");
    expect(main).toContain("location.reload");
  });

  it("shows an indeterminate progress overlay until the native PDF iframe finishes loading", () => {
    const opening = readFileSync(resolve(root, "src/components/preview/PdfOpeningStatus.tsx"), "utf8");
    expect(opening).toContain('data-testid="preview-native-pdf-progress"');
    expect(opening).toContain('role="progressbar"');
    expect(opening).toMatch(/aria-busy/);
    expect(native).toContain("PdfOpeningStatus");
    expect(native).toContain("onLoad");
    expect(native).toContain("openingPdf");
  });

  it("keeps the PDF stage and iframe stretched so the pane is not a top strip", () => {
    const windowCss = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.css"), "utf8");
    const desktopCss = readFileSync(resolve(root, "src/styles/desktop.css"), "utf8");
    expect(windowCss.replace(/\s+/g, " ")).toMatch(
      /\.filewisely-content \.filewisely-native-pdf[^{]*\{[^}]*display:\s*flex/,
    );
    expect(windowCss.replace(/\s+/g, " ")).toMatch(
      /\.filewisely-content \.filewisely-native-pdf[^{]*\{[^}]*flex-direction:\s*column/,
    );
    expect(desktopCss.replace(/\s+/g, " ")).toMatch(
      /\.filewisely-pdf-stage[^{]*\{[^}]*flex:\s*1 1 auto/,
    );
    expect(desktopCss.replace(/\s+/g, " ")).toMatch(
      /\.filewisely-pdf-stage[^{]*\{[^}]*height:\s*100%/,
    );
    expect(desktopCss.replace(/\s+/g, " ")).toMatch(
      /\.filewisely-pdf-stage \.preview-native-pdf[^{]*\{[^}]*flex:\s*1 1 auto/,
    );
    expect(desktopCss.replace(/\s+/g, " ")).toMatch(
      /\.filewisely-pdf-stage \.preview-native-pdf[^{]*\{[^}]*min-height:\s*0/,
    );
  });
});


