import { describe, expect, it } from "vitest";
import {
  browserDesktopIsFront,
  cascadeDesktopFrame,
  centerDesktopFrame,
  desktopWindowDragBounds,
  framesNearlyEqual,
  moveDesktopFrame,
  resizeDesktopFrame,
} from "./desktopWindowFrame";

const bounds = { width: 1200, height: 800 };

describe("desktopWindowFrame", () => {
  it("centers a default window inside the surface", () => {
    const frame = centerDesktopFrame({ width: 1400, height: 900 });
    expect(frame).toEqual({ x: 140, y: 70, width: 1120, height: 760 });
  });

  it("centers a smaller preferred frame without changing the shared default", () => {
    const frame = centerDesktopFrame(bounds, { width: 640, height: 320 });
    expect(frame).toEqual({ x: 280, y: 240, width: 640, height: 320 });
  });

  it("lets one window open below the shared minimum", () => {
    const frame = centerDesktopFrame(
      bounds,
      { width: 560, height: 200 },
      { width: 440, height: 160 },
    );
    expect(frame).toEqual({ x: 320, y: 300, width: 560, height: 200 });
  });

  it("cascades a frame down-right from a source window and detects near-equal frames", () => {
    const source = { x: 80, y: 60, width: 900, height: 620 };
    const cascaded = cascadeDesktopFrame(source, bounds);
    expect(cascaded.x).toBeGreaterThan(source.x);
    expect(cascaded.y).toBeGreaterThan(source.y);
    expect(cascaded.width).toBe(source.width);
    expect(cascaded.height).toBe(source.height);
    expect(cascaded.x + cascaded.width).toBeLessThanOrEqual(bounds.width);
    expect(cascaded.y + cascaded.height).toBeLessThanOrEqual(bounds.height);
    expect(framesNearlyEqual(source, { ...source })).toBe(true);
    expect(framesNearlyEqual(source, cascaded)).toBe(false);
  });

  it("moves and resizes without leaving the surface", () => {
    const start = centerDesktopFrame(bounds);
    const moved = moveDesktopFrame(start, 20, 10, bounds);
    expect(moved.x).toBe(start.x + 20);
    expect(moved.y).toBe(start.y + 10);
    expect(moved.width).toBe(start.width);

    const grown = resizeDesktopFrame(moved, "se", 50, 30, bounds);
    expect(grown.width).toBe(moved.width + 50);
    expect(grown.height).toBe(moved.height + 30);
    expect(grown.x + grown.width).toBeLessThanOrEqual(bounds.width);
    expect(grown.y + grown.height).toBeLessThanOrEqual(bounds.height);
  });

  it("moves a window into an extended visible area without resizing it", () => {
    const start = { x: 40, y: 20, width: 600, height: 500 };
    const bounds = desktopWindowDragBounds(
      { width: 900, height: 600, top: 100 },
      { bottom: 860 },
    );
    const moved = moveDesktopFrame(start, 0, 900, bounds);
    expect(moved).toEqual({ x: 40, y: 260, width: 600, height: 500 });
  });

  it("treats the browser as front only when it is the top open window", () => {
    const open = { open: true, minimized: false };
    const hidden = { open: true, minimized: true };
    expect(
      browserDesktopIsFront(["files", "browser"], {
        files: open,
        browser: open,
      }),
    ).toBe(true);
    expect(
      browserDesktopIsFront(["browser", "terminal"], {
        browser: open,
        terminal: open,
      }),
    ).toBe(false);
    expect(
      browserDesktopIsFront(["browser"], { browser: hidden }),
    ).toBe(false);
  });
});
