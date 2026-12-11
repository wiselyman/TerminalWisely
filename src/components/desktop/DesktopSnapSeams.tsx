import { useMemo, useRef, type PointerEvent as ReactPointerEvent } from "react";
import {
  applySnapSeamDrag,
  seamsFromPlacements,
  type SnapSeam,
} from "../../lib/desktopSnapSeams";
import { getDesktopSurfaceHost } from "../../lib/desktopSurfaceHost";
import { useDesktopStore, type DesktopAppId } from "../../stores/desktopStore";

export function DesktopSnapSeams() {
  const apps = useDesktopStore((s) => s.apps);
  const snapPlacements = useDesktopStore((s) => s.snapPlacements);
  const patchSnapPlacements = useDesktopStore((s) => s.patchSnapPlacements);
  const dragRef = useRef<{
    seam: SnapSeam;
    origin: number;
    base: typeof snapPlacements;
  } | null>(null);

  const activePlacements = useMemo(() => {
    const next: typeof snapPlacements = {};
    for (const [id, placement] of Object.entries(snapPlacements) as [
      DesktopAppId,
      (typeof snapPlacements)[DesktopAppId],
    ][]) {
      const win = apps[id];
      if (!placement || !win?.open || win.minimized || !win.snapped) continue;
      next[id] = placement;
    }
    return next;
  }, [apps, snapPlacements]);

  const seams = useMemo(() => seamsFromPlacements(activePlacements), [activePlacements]);
  if (seams.length === 0) return null;

  const onSeamPointerDown = (seam: SnapSeam, event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const surface = getDesktopSurfaceHost();
    if (!surface) return;
    const bounds = surface.getBoundingClientRect();
    dragRef.current = {
      seam,
      origin: seam.axis === "x" ? event.clientX : event.clientY,
      base: { ...activePlacements },
    };
    const move = (ev: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const deltaPx = (seam.axis === "x" ? ev.clientX : ev.clientY) - drag.origin;
      const span = seam.axis === "x" ? bounds.width : bounds.height;
      if (span <= 0) return;
      const next = applySnapSeamDrag(drag.base, drag.seam, deltaPx / span);
      patchSnapPlacements(next as Partial<Record<DesktopAppId, (typeof next)[string]>>);
    };
    const up = () => {
      dragRef.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div className="desktop-snap-seams" data-testid="desktop-snap-seams" aria-hidden="true">
      {seams.map((seam, index) => {
        const style =
          seam.axis === "x"
            ? {
                left: `${seam.position * 100}%`,
                top: `${seam.start * 100}%`,
                height: `${(seam.end - seam.start) * 100}%`,
              }
            : {
                top: `${seam.position * 100}%`,
                left: `${seam.start * 100}%`,
                width: `${(seam.end - seam.start) * 100}%`,
              };
        return (
          <div
            key={`${seam.axis}-${seam.position.toFixed(4)}-${index}`}
            className={`desktop-snap-seam desktop-snap-seam-${seam.axis}`}
            style={style}
            data-testid="desktop-snap-seam"
            data-axis={seam.axis}
            onPointerDown={(event) => onSeamPointerDown(seam, event)}
          />
        );
      })}
    </div>
  );
}
