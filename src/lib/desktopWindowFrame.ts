import type { DesktopAppId } from "../stores/desktopStore";

export interface DesktopWindowFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const DESKTOP_FRAME_DEFAULT = { width: 1120, height: 760 };
export const DESKTOP_FRAME_MIN = { width: 480, height: 320 };

export type DesktopResizeEdge =
  | "n"
  | "s"
  | "e"
  | "w"
  | "ne"
  | "nw"
  | "se"
  | "sw";

export const DESKTOP_RESIZE_EDGES: DesktopResizeEdge[] = [
  "n",
  "s",
  "e",
  "w",
  "ne",
  "nw",
  "se",
  "sw",
];

type Bounds = { width: number; height: number };

export function desktopWindowDragBounds(
  surface: { width: number; height: number; top: number },
  stage: { bottom: number } | null,
): Bounds {
  return {
    width: surface.width,
    height: stage ? Math.max(surface.height, stage.bottom - surface.top) : surface.height,
  };
}

export function clampDesktopFrame(
  frame: DesktopWindowFrame,
  bounds: Bounds,
  min: { width: number; height: number } = DESKTOP_FRAME_MIN,
): DesktopWindowFrame {
  const minW = Math.min(min.width, Math.max(0, bounds.width));
  const minH = Math.min(min.height, Math.max(0, bounds.height));
  const width = Math.max(minW, Math.min(frame.width, Math.max(minW, bounds.width)));
  const height = Math.max(minH, Math.min(frame.height, Math.max(minH, bounds.height)));
  const x = Math.min(Math.max(0, frame.x), Math.max(0, bounds.width - width));
  const y = Math.min(Math.max(0, frame.y), Math.max(0, bounds.height - height));
  return { x, y, width, height };
}

export function centerDesktopFrame(
  bounds: Bounds,
  preferred: { width: number; height: number } = DESKTOP_FRAME_DEFAULT,
  min: { width: number; height: number } = DESKTOP_FRAME_MIN,
): DesktopWindowFrame {
  const width = Math.min(preferred.width, bounds.width);
  const height = Math.min(preferred.height, bounds.height);
  return clampDesktopFrame(
    {
      x: (bounds.width - width) / 2,
      y: (bounds.height - height) / 2,
      width,
      height,
    },
    bounds,
    min,
  );
}

/** Cascaded float step so a launched app does not fully cover its source window. */
export const DESKTOP_CASCADE_STEP = 56;

export function framesNearlyEqual(
  a: DesktopWindowFrame,
  b: DesktopWindowFrame,
  tolerance = 8,
): boolean {
  return (
    Math.abs(a.x - b.x) <= tolerance &&
    Math.abs(a.y - b.y) <= tolerance &&
    Math.abs(a.width - b.width) <= tolerance &&
    Math.abs(a.height - b.height) <= tolerance
  );
}

/** Place a window a step down-right from `source`, clamped to the surface. */
export function cascadeDesktopFrame(
  source: DesktopWindowFrame,
  bounds: Bounds,
  step = DESKTOP_CASCADE_STEP,
): DesktopWindowFrame {
  return clampDesktopFrame(
    {
      x: source.x + step,
      y: source.y + step,
      width: source.width,
      height: source.height,
    },
    bounds,
  );
}

/** Synthetic clamp box when the live surface size is unknown. */
export function boundsForCascade(source: DesktopWindowFrame, step = DESKTOP_CASCADE_STEP): Bounds {
  return {
    width: source.x + source.width + step * 2,
    height: source.y + source.height + step * 2,
  };
}

export function moveDesktopFrame(
  start: DesktopWindowFrame,
  dx: number,
  dy: number,
  bounds: Bounds,
  min: { width: number; height: number } = DESKTOP_FRAME_MIN,
): DesktopWindowFrame {
  return clampDesktopFrame(
    {
      x: start.x + dx,
      y: start.y + dy,
      width: start.width,
      height: start.height,
    },
    bounds,
    min,
  );
}

export function resizeDesktopFrame(
  start: DesktopWindowFrame,
  edge: DesktopResizeEdge,
  dx: number,
  dy: number,
  bounds: Bounds,
  min: { width: number; height: number } = DESKTOP_FRAME_MIN,
): DesktopWindowFrame {
  let { x, y, width, height } = start;
  if (edge.includes("e")) width += dx;
  if (edge.includes("s")) height += dy;
  if (edge.includes("w")) {
    width -= dx;
    x += dx;
  }
  if (edge.includes("n")) {
    height -= dy;
    y += dy;
  }
  return clampDesktopFrame({ x, y, width, height }, bounds, min);
}

type WindowFlags = { open: boolean; minimized: boolean };

/** The topmost open, not-minimized desktop window. */
export function frontDesktopApp(
  focusOrder: readonly DesktopAppId[],
  apps: Partial<Record<DesktopAppId, WindowFlags>>,
): DesktopAppId | null {
  for (let i = focusOrder.length - 1; i >= 0; i -= 1) {
    const id = focusOrder[i];
    const win = apps[id];
    if (win?.open && !win.minimized) return id;
  }
  return null;
}

export function browserDesktopIsFront(
  focusOrder: readonly DesktopAppId[],
  apps: Partial<Record<DesktopAppId, WindowFlags>>,
): boolean {
  return frontDesktopApp(focusOrder, apps) === "browser";
}
