import { describe, expect, it } from "vitest";
import { selectPdfSrcMode } from "./pdfSrcMode";

describe("selectPdfSrcMode", () => {
  it("paints from path first and stays on path while bytes warm the cache", () => {
    expect(selectPdfSrcMode({
      hasPath: true,
      hasRetainedUrl: false,
      hasBytes: false,
      pathPaintLocked: false,
    })).toBe("path");
    expect(selectPdfSrcMode({
      hasPath: true,
      hasRetainedUrl: true,
      hasBytes: true,
      pathPaintLocked: true,
    })).toBe("path");
  });

  it("prefers a retained blob on a fresh mount so remounts stay CJK-safe", () => {
    expect(selectPdfSrcMode({
      hasPath: true,
      hasRetainedUrl: true,
      hasBytes: true,
      pathPaintLocked: false,
    })).toBe("retained");
  });

  it("falls back to bytes when there is no path", () => {
    expect(selectPdfSrcMode({
      hasPath: false,
      hasRetainedUrl: false,
      hasBytes: true,
      pathPaintLocked: false,
    })).toBe("bytes");
  });
});
