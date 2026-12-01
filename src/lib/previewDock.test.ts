import { describe, expect, it } from "vitest";
import { previewDockVisible } from "./previewDock";

describe("previewDockVisible", () => {
  it("hides the bottom strip while FileWisely hosts the session", () => {
    expect(previewDockVisible({ minimized: true, tabCount: 2, hostedByFileWisely: true })).toBe(false);
  });

  it("keeps the minimized strip for a preview that FileWisely does not host", () => {
    expect(previewDockVisible({ minimized: true, tabCount: 1, hostedByFileWisely: false })).toBe(true);
    expect(previewDockVisible({ minimized: false, tabCount: 1, hostedByFileWisely: false })).toBe(false);
    expect(previewDockVisible({ minimized: true, tabCount: 0, hostedByFileWisely: false })).toBe(false);
  });
});
