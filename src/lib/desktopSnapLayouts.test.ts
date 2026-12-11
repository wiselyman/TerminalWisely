import { describe, expect, it } from "vitest";
import { DESKTOP_FRAME_MIN } from "./desktopWindowFrame";
import {
  DESKTOP_SNAP_LAYOUT_IDS,
  frameForSnapRegion,
  regionsForLayout,
  type DesktopSnapLayoutId,
} from "./desktopSnapLayouts";

const bounds = { width: 1200, height: 800 };

function area(r: { x: number; y: number; width: number; height: number }) {
  return r.width * r.height;
}

function overlaps(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

describe("desktopSnapLayouts", () => {
  it("exposes the five Arrange-style layout ids", () => {
    expect(DESKTOP_SNAP_LAYOUT_IDS).toEqual([
      "halves",
      "rows",
      "right-stack",
      "top-stack",
      "quads",
    ]);
  });

  it.each(DESKTOP_SNAP_LAYOUT_IDS as DesktopSnapLayoutId[])(
    "%s regions tile the surface without overlap",
    (layoutId) => {
      const regions = regionsForLayout(bounds, layoutId);
      expect(regions.length).toBeGreaterThanOrEqual(2);
      const total = regions.reduce((sum, region) => sum + area(region), 0);
      expect(total).toBe(bounds.width * bounds.height);
      for (let i = 0; i < regions.length; i += 1) {
        for (let j = i + 1; j < regions.length; j += 1) {
          expect(overlaps(regions[i], regions[j])).toBe(false);
        }
      }
      for (const region of regions) {
        expect(region.x).toBeGreaterThanOrEqual(0);
        expect(region.y).toBeGreaterThanOrEqual(0);
        expect(region.x + region.width).toBeLessThanOrEqual(bounds.width);
        expect(region.y + region.height).toBeLessThanOrEqual(bounds.height);
        expect(region.id.length).toBeGreaterThan(0);
      }
    },
  );

  it("uses exact cell frames even when smaller than DESKTOP_FRAME_MIN", () => {
    const narrow = { width: 900, height: 600 };
    const regions = regionsForLayout(narrow, "right-stack");
    expect(regions).toHaveLength(3);
    const stacked = regions.find((region) => region.id === "right-top");
    expect(stacked).toBeTruthy();
    const frame = frameForSnapRegion(stacked!);
    expect(frame).toEqual({
      x: stacked!.x,
      y: stacked!.y,
      width: stacked!.width,
      height: stacked!.height,
    });
    expect(frame.height).toBeLessThan(DESKTOP_FRAME_MIN.height);
  });

  it("matches expected cell counts for each layout", () => {
    expect(regionsForLayout(bounds, "halves")).toHaveLength(2);
    expect(regionsForLayout(bounds, "rows")).toHaveLength(2);
    expect(regionsForLayout(bounds, "right-stack")).toHaveLength(3);
    expect(regionsForLayout(bounds, "top-stack")).toHaveLength(3);
    expect(regionsForLayout(bounds, "quads")).toHaveLength(4);
  });

  it("builds rows as top/bottom and top-stack as top plus bottom left/right", () => {
    const rows = regionsForLayout(bounds, "rows");
    expect(rows.map((r) => r.id)).toEqual(["top", "bottom"]);
    expect(rows[0].height + rows[1].height).toBe(bounds.height);

    const stacked = regionsForLayout(bounds, "top-stack");
    expect(stacked.map((r) => r.id)).toEqual(["top", "bottom-left", "bottom-right"]);
    expect(stacked[0].width).toBe(bounds.width);
  });
});
