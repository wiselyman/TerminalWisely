import { beforeEach, describe, expect, it, vi } from "vitest";

const launchApp = vi.fn();
const setAppFrame = vi.fn();

vi.mock("../stores/desktopStore", () => ({
  useDesktopStore: {
    getState: () => ({
      target: { kind: "local" as const },
      launchApp,
      setAppFrame,
      apps: {
        files: { open: true, minimized: false, maximized: false, snapped: false },
        filewisely: { open: false, minimized: false, maximized: false, snapped: false },
      },
      frames: {
        files: { x: 40, y: 30, width: 1000, height: 680 },
        filewisely: undefined,
      },
    }),
  },
}));

describe("requestFileWiselyOpen from Files", () => {
  beforeEach(async () => {
    vi.resetModules();
    launchApp.mockClear();
    setAppFrame.mockClear();
  });

  it("marks a collapsed-tree preference and cascades Workbench off the Files frame", async () => {
    const mod = await import("./fileWiselyOpen");
    expect(mod.peekFileWiselyPreferCollapsedTree()).toBe(false);
    mod.requestFileWiselyOpen("/tmp/note.md");
    expect(launchApp).toHaveBeenCalledWith("filewisely");
    expect(mod.peekFileWiselyPreferCollapsedTree()).toBe(true);
    expect(setAppFrame).toHaveBeenCalledWith(
      "filewisely",
      expect.objectContaining({
        x: expect.any(Number),
        y: expect.any(Number),
        width: 1000,
        height: 680,
      }),
    );
    const frame = setAppFrame.mock.calls[0][1] as { x: number; y: number };
    expect(frame.x).toBeGreaterThan(40);
    expect(frame.y).toBeGreaterThan(30);
    expect(mod.consumeFileWiselyPreferCollapsedTree()).toBe(true);
    expect(mod.peekFileWiselyPreferCollapsedTree()).toBe(false);
  });
});
