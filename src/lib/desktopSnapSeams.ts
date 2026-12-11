import type { NormalizedSnapPlacement } from "./desktopSnapLayouts";

export const SNAP_TILE_MIN = 0.12;
const EDGE_EPS = 0.002;

export type SnapSeam = {
  axis: "x" | "y";
  position: number;
  before: string[];
  after: string[];
  start: number;
  end: number;
};

type PlacementMap = Partial<Record<string, NormalizedSnapPlacement>>;

function overlaps(a0: number, a1: number, b0: number, b1: number) {
  return Math.min(a1, b1) - Math.max(a0, b0) > EDGE_EPS;
}

function entries(placements: PlacementMap) {
  return Object.entries(placements).filter(
    (entry): entry is [string, NormalizedSnapPlacement] => !!entry[1],
  );
}

function mergeSeam(
  seams: SnapSeam[],
  axis: "x" | "y",
  position: number,
  beforeId: string,
  afterId: string,
  start: number,
  end: number,
) {
  const existing = seams.find(
    (seam) => seam.axis === axis && Math.abs(seam.position - position) < EDGE_EPS,
  );
  if (existing) {
    if (!existing.before.includes(beforeId)) existing.before.push(beforeId);
    if (!existing.after.includes(afterId)) existing.after.push(afterId);
    existing.start = Math.min(existing.start, start);
    existing.end = Math.max(existing.end, end);
    existing.position = (existing.position + position) / 2;
    return;
  }
  seams.push({
    axis,
    position,
    before: [beforeId],
    after: [afterId],
    start,
    end,
  });
}

export function seamsFromPlacements(placements: PlacementMap): SnapSeam[] {
  const items = entries(placements);
  const seams: SnapSeam[] = [];
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const [idA, a] = items[i];
      const [idB, b] = items[j];
      const aRight = a.x + a.width;
      const bRight = b.x + b.width;
      const aBottom = a.y + a.height;
      const bBottom = b.y + b.height;

      if (Math.abs(aRight - b.x) < EDGE_EPS && overlaps(a.y, aBottom, b.y, bBottom)) {
        mergeSeam(seams, "x", aRight, idA, idB, Math.max(a.y, b.y), Math.min(aBottom, bBottom));
      } else if (Math.abs(bRight - a.x) < EDGE_EPS && overlaps(a.y, aBottom, b.y, bBottom)) {
        mergeSeam(seams, "x", bRight, idB, idA, Math.max(a.y, b.y), Math.min(aBottom, bBottom));
      }

      if (Math.abs(aBottom - b.y) < EDGE_EPS && overlaps(a.x, aRight, b.x, bRight)) {
        mergeSeam(seams, "y", aBottom, idA, idB, Math.max(a.x, b.x), Math.min(aRight, bRight));
      } else if (Math.abs(bBottom - a.y) < EDGE_EPS && overlaps(a.x, aRight, b.x, bRight)) {
        mergeSeam(seams, "y", bBottom, idB, idA, Math.max(a.x, b.x), Math.min(aRight, bRight));
      }
    }
  }
  return seams;
}

export function applySnapSeamDrag(
  placements: PlacementMap,
  seam: SnapSeam,
  delta: number,
): PlacementMap {
  const next: PlacementMap = { ...placements };
  if (seam.axis === "x") {
    let low = 0;
    let high = 1;
    for (const id of seam.before) {
      const tile = placements[id];
      if (!tile) continue;
      low = Math.max(low, tile.x + SNAP_TILE_MIN);
    }
    for (const id of seam.after) {
      const tile = placements[id];
      if (!tile) continue;
      high = Math.min(high, tile.x + tile.width - SNAP_TILE_MIN);
    }
    const position = Math.min(high, Math.max(low, seam.position + delta));
    for (const id of seam.before) {
      const tile = placements[id];
      if (!tile) continue;
      next[id] = { ...tile, width: position - tile.x };
    }
    for (const id of seam.after) {
      const tile = placements[id];
      if (!tile) continue;
      const right = tile.x + tile.width;
      next[id] = { ...tile, x: position, width: right - position };
    }
    return next;
  }

  let low = 0;
  let high = 1;
  for (const id of seam.before) {
    const tile = placements[id];
    if (!tile) continue;
    low = Math.max(low, tile.y + SNAP_TILE_MIN);
  }
  for (const id of seam.after) {
    const tile = placements[id];
    if (!tile) continue;
    high = Math.min(high, tile.y + tile.height - SNAP_TILE_MIN);
  }
  const position = Math.min(high, Math.max(low, seam.position + delta));
  for (const id of seam.before) {
    const tile = placements[id];
    if (!tile) continue;
    next[id] = { ...tile, height: position - tile.y };
  }
  for (const id of seam.after) {
    const tile = placements[id];
    if (!tile) continue;
    const bottom = tile.y + tile.height;
    next[id] = { ...tile, y: position, height: bottom - position };
  }
  return next;
}
