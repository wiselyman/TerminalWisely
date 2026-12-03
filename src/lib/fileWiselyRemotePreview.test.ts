import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  fileWiselyRemotePreviewStatus,
  needsFileWiselyRemotePreview,
} from "./fileWiselyRemotePreview";

describe("needsFileWiselyRemotePreview", () => {
  it("reopens when the store tab is missing or idle without a cache path", () => {
    expect(needsFileWiselyRemotePreview(null)).toBe(true);
    expect(needsFileWiselyRemotePreview({ loading: false, error: null, cachePath: null })).toBe(true);
  });

  it("does not reopen while loading, on error, or when cache exists", () => {
    expect(needsFileWiselyRemotePreview({ loading: true, error: null, cachePath: null })).toBe(false);
    expect(needsFileWiselyRemotePreview({ loading: false, error: "boom", cachePath: null })).toBe(false);
    expect(needsFileWiselyRemotePreview({ loading: false, error: null, cachePath: "/tmp/a.zip" })).toBe(false);
  });
});

describe("fileWiselyRemotePreviewStatus", () => {
  it("maps idle SSH gaps to loading instead of a stuck waiting state", () => {
    expect(fileWiselyRemotePreviewStatus(null)).toBe("loading");
    expect(fileWiselyRemotePreviewStatus({ loading: false, error: null, cachePath: null })).toBe("loading");
    expect(fileWiselyRemotePreviewStatus({ loading: true, error: null, cachePath: null })).toBe("loading");
    expect(fileWiselyRemotePreviewStatus({ loading: false, error: "x", cachePath: null })).toBe("error");
    expect(fileWiselyRemotePreviewStatus({ loading: false, error: null, cachePath: "/c" })).toBe("ready");
  });
});

describe("FileWisely remote preview wiring", () => {
  const root = resolve(import.meta.dirname, "../..");

  it("reactivates SSH preview tabs through openPreview and never paints waiting for idle gaps", () => {
    const windowSource = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.tsx"), "utf8");
    const preview = readFileSync(resolve(root, "src/components/desktop/FileWiselyDocumentPreview.tsx"), "utf8");
    expect(windowSource).toContain("needsFileWiselyRemotePreview");
    expect(windowSource).toContain("ensureRemotePreview");
    expect(windowSource).toMatch(/tab\.kind === "preview"[\s\S]*ensureRemotePreview/);
    expect(windowSource).toMatch(/ensureRemotePreview[\s\S]*openPreview/);
    expect(preview).toContain("fileWiselyRemotePreviewStatus");
    expect(preview).not.toContain("fileWisely.waitingPreview");
    expect(preview).toContain("fileWisely.loadingPreview");
  });
});
