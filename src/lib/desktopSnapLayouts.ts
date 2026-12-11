import type { DesktopWindowFrame } from "./desktopWindowFrame";

export type DesktopSnapLayoutId =
  | "halves"
  | "rows"
  | "right-stack"
  | "top-stack"
  | "quads";

export const DESKTOP_SNAP_LAYOUT_IDS: DesktopSnapLayoutId[] = [
  "halves",
  "rows",
  "right-stack",
  "top-stack",
  "quads",
];

export type SnapRegion = DesktopWindowFrame & { id: string };

type Bounds = { width: number; height: number };

function col(bounds: Bounds, x0: number, x1: number, id: string): SnapRegion {
  return {
    id,
    x: x0,
    y: 0,
    width: x1 - x0,
    height: bounds.height,
  };
}

function row(bounds: Bounds, y0: number, y1: number, id: string): SnapRegion {
  return {
    id,
    x: 0,
    y: y0,
    width: bounds.width,
    height: y1 - y0,
  };
}

function cell(
  x: number,
  y: number,
  width: number,
  height: number,
  id: string,
): SnapRegion {
  return { id, x, y, width, height };
}

/** Integer-safe split points so region areas sum exactly to the surface. */
function splitPoints(total: number, ratios: number[]): number[] {
  const points = [0];
  let used = 0;
  for (let i = 0; i < ratios.length - 1; i += 1) {
    used += Math.round(total * ratios[i]);
    points.push(used);
  }
  points.push(total);
  return points;
}

export function regionsForLayout(bounds: Bounds, layoutId: DesktopSnapLayoutId): SnapRegion[] {
  const { width: w, height: h } = bounds;
  switch (layoutId) {
    case "halves": {
      const [a, b, c] = splitPoints(w, [0.5, 0.5]);
      return [col(bounds, a, b, "left"), col(bounds, b, c, "right")];
    }
    case "rows": {
      const [a, b, c] = splitPoints(h, [0.5, 0.5]);
      return [row(bounds, a, b, "top"), row(bounds, b, c, "bottom")];
    }
    case "right-stack": {
      const [a, b, c] = splitPoints(w, [0.5, 0.5]);
      const [, midY, bottom] = splitPoints(h, [0.5, 0.5]);
      return [
        col(bounds, a, b, "left"),
        cell(b, 0, c - b, midY, "right-top"),
        cell(b, midY, c - b, bottom - midY, "right-bottom"),
      ];
    }
    case "top-stack": {
      const [a, b, c] = splitPoints(h, [0.5, 0.5]);
      const [, midX, right] = splitPoints(w, [0.5, 0.5]);
      return [
        row(bounds, a, b, "top"),
        cell(0, b, midX, c - b, "bottom-left"),
        cell(midX, b, right - midX, c - b, "bottom-right"),
      ];
    }
    case "quads": {
      const [x0, x1, x2] = splitPoints(w, [0.5, 0.5]);
      const [y0, y1, y2] = splitPoints(h, [0.5, 0.5]);
      return [
        cell(x0, y0, x1 - x0, y1 - y0, "nw"),
        cell(x1, y0, x2 - x1, y1 - y0, "ne"),
        cell(x0, y1, x1 - x0, y2 - y1, "sw"),
        cell(x1, y1, x2 - x1, y2 - y1, "se"),
      ];
    }
  }
}

/** Exact cell frame — may be smaller than DESKTOP_FRAME_MIN. */
export function frameForSnapRegion(region: SnapRegion): DesktopWindowFrame {
  return {
    x: region.x,
    y: region.y,
    width: region.width,
    height: region.height,
  };
}

/** Stage-relative unit rect so tiles still fill after Dock is covered. */
export type NormalizedSnapPlacement = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function normalizeSnapRegion(
  region: SnapRegion,
  bounds: Bounds,
): NormalizedSnapPlacement {
  return {
    x: bounds.width ? region.x / bounds.width : 0,
    y: bounds.height ? region.y / bounds.height : 0,
    width: bounds.width ? region.width / bounds.width : 1,
    height: bounds.height ? region.height / bounds.height : 1,
  };
}
