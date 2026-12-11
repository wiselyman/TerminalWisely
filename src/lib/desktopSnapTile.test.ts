import { describe, expect, it } from "vitest";
import { normalizeSnapRegion, regionsForLayout } from "./desktopSnapLayouts";

describe("desktop snap tile partitions", () => {
  it("normalizes snap regions so tiles fill the stage after Dock is covered", () => {
    const bounds = { width: 1000, height: 700 };
    const [left] = regionsForLayout(bounds, "halves");
    expect(normalizeSnapRegion(left, bounds)).toEqual({
      x: 0,
      y: 0,
      width: 0.5,
      height: 1,
    });
  });
});
