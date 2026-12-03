/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearPreviewPdfUrlsForTests,
  forgetPreviewPdfUrl,
  peekPreviewPdfUrl,
  retainPreviewPdfUrl,
} from "./previewPdfUrl";

afterEach(() => {
  clearPreviewPdfUrlsForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("preview PDF object URL cache", () => {
  it("creates one object URL per key and reuses it for the same bytes session", () => {
    const create = vi.fn(() => "blob:pdf-1");
    const revoke = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: create,
      revokeObjectURL: revoke,
    });
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    const first = retainPreviewPdfUrl("local\0/a.pdf", bytes);
    const second = retainPreviewPdfUrl("local\0/a.pdf", bytes);
    expect(first).toBe("blob:pdf-1");
    expect(second).toBe(first);
    expect(create).toHaveBeenCalledTimes(1);
    expect(peekPreviewPdfUrl("local\0/a.pdf")).toBe(first);
    forgetPreviewPdfUrl("local\0/a.pdf");
    expect(peekPreviewPdfUrl("local\0/a.pdf")).toBeNull();
    expect(revoke).toHaveBeenCalledWith("blob:pdf-1");
  });
});
