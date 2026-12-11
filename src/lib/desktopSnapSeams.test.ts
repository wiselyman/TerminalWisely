import { describe, expect, it } from "vitest";
import type { NormalizedSnapPlacement } from "./desktopSnapLayouts";
import { applySnapSeamDrag, seamsFromPlacements } from "./desktopSnapSeams";

const halves = {
  files: { x: 0, y: 0, width: 0.5, height: 1 },
  processes: { x: 0.5, y: 0, width: 0.5, height: 1 },
} satisfies Record<string, NormalizedSnapPlacement>;

const quads = {
  a: { x: 0, y: 0, width: 0.5, height: 0.5 },
  b: { x: 0.5, y: 0, width: 0.5, height: 0.5 },
  c: { x: 0, y: 0.5, width: 0.5, height: 0.5 },
  d: { x: 0.5, y: 0.5, width: 0.5, height: 0.5 },
} satisfies Record<string, NormalizedSnapPlacement>;

describe("desktopSnapSeams", () => {
  it("finds the shared vertical seam for left/right halves", () => {
    const seams = seamsFromPlacements(halves);
    expect(seams).toHaveLength(1);
    expect(seams[0]).toMatchObject({
      axis: "x",
      position: 0.5,
      before: ["files"],
      after: ["processes"],
    });
  });

  it("finds both seams for a four-quadrant layout", () => {
    const seams = seamsFromPlacements(quads);
    expect(seams.filter((seam) => seam.axis === "x")).toHaveLength(1);
    expect(seams.filter((seam) => seam.axis === "y")).toHaveLength(1);
    const vertical = seams.find((seam) => seam.axis === "x")!;
    expect(vertical.before.sort()).toEqual(["a", "c"]);
    expect(vertical.after.sort()).toEqual(["b", "d"]);
  });

  it("drags a vertical seam and keeps the stage fully covered", () => {
    const next = applySnapSeamDrag(halves, {
      axis: "x",
      position: 0.5,
      before: ["files"],
      after: ["processes"],
      start: 0,
      end: 1,
    }, 0.2);
    expect(next.files!.x).toBe(0);
    expect(next.files!.width).toBeCloseTo(0.7, 10);
    expect(next.processes!.x).toBeCloseTo(0.7, 10);
    expect(next.processes!.width).toBeCloseTo(0.3, 10);
    const area =
      next.files!.width * next.files!.height +
      next.processes!.width * next.processes!.height;
    expect(area).toBeCloseTo(1, 10);
  });

  it("clamps seam drag so tiles stay above the minimum size", () => {
    const next = applySnapSeamDrag(halves, {
      axis: "x",
      position: 0.5,
      before: ["files"],
      after: ["processes"],
      start: 0,
      end: 1,
    }, 0.9);
    expect(next.files!.width).toBeLessThanOrEqual(1 - 0.12);
    expect(next.processes!.width).toBeGreaterThanOrEqual(0.12);
  });
});
