import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  DESKTOP_SNAP_LAYOUT_IDS,
  normalizeSnapRegion,
  regionsForLayout,
  type DesktopSnapLayoutId,
  type SnapRegion,
} from "../../lib/desktopSnapLayouts";
import { getDesktopSurfaceHost } from "../../lib/desktopSurfaceHost";
import {
  useDesktopStore,
  type DesktopAppId,
} from "../../stores/desktopStore";
import { getDesktopAppsForTarget } from "./desktopApps";

type Props = {
  appId: DesktopAppId;
  onClose: () => void;
};

type FillState = {
  layoutId: DesktopSnapLayoutId;
  occupied: Partial<Record<string, DesktopAppId>>;
  selectedRegionId: string;
};

function surfaceBounds() {
  const surface = getDesktopSurfaceHost();
  if (!surface) return null;
  const rect = surface.getBoundingClientRect();
  if (rect.width < 32 || rect.height < 32) return null;
  return { width: rect.width, height: rect.height };
}

function snapApp(appId: DesktopAppId, region: SnapRegion, bounds: { width: number; height: number }) {
  const desk = useDesktopStore.getState();
  const win = desk.apps[appId];
  if (!win?.open) return;
  if (win.minimized) desk.restoreApp(appId);
  desk.setAppSnapped(appId, normalizeSnapRegion(region, bounds));
}

function firstEmptyRegionId(
  layoutId: DesktopSnapLayoutId,
  occupied: Partial<Record<string, DesktopAppId>>,
) {
  const regions = regionsForLayout({ width: 100, height: 100 }, layoutId);
  return regions.find((region) => !occupied[region.id])?.id ?? regions[0]?.id ?? "";
}

export function DesktopSnapLayoutsMenu({ appId, onClose }: Props) {
  const { t } = useTranslation("tools");
  const target = useDesktopStore((s) => s.target);
  const apps = useDesktopStore((s) => s.apps);
  const [fill, setFill] = useState<FillState | null>(null);

  const catalog = useMemo(() => getDesktopAppsForTarget(target), [target]);
  const candidates = useMemo(
    () =>
      catalog.filter(
        (app) =>
          app.id !== appId &&
          apps[app.id]?.open &&
          !(fill && Object.values(fill.occupied).includes(app.id)),
      ),
    [appId, apps, catalog, fill],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onPointer = (event: PointerEvent) => {
      // Fill phase stays open until Done / Esc / all slots filled — picking apps is otherwise too easy to dismiss.
      if (fill) return;
      const targetNode = event.target;
      if (!(targetNode instanceof Element)) return;
      if (targetNode.closest('[data-testid="desktop-snap-layouts"]')) return;
      if (targetNode.closest(".desktop-snap-layouts-anchor")) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, [fill, onClose]);

  const placeCurrent = (layoutId: DesktopSnapLayoutId, region: SnapRegion) => {
    const bounds = surfaceBounds();
    if (!bounds) {
      onClose();
      return;
    }
    const regions = regionsForLayout(bounds, layoutId);
    const match = regions.find((item) => item.id === region.id) ?? region;
    snapApp(appId, match, bounds);
    const occupied = { [match.id]: appId };
    const remaining = candidates.filter((app) => app.id !== appId);
    if (remaining.length === 0 || regions.length <= 1) {
      onClose();
      return;
    }
    setFill({
      layoutId,
      occupied,
      selectedRegionId: firstEmptyRegionId(layoutId, occupied),
    });
  };

  const placeOther = (regionId: string, otherId: DesktopAppId) => {
    if (!fill) return;
    const bounds = surfaceBounds();
    if (!bounds) {
      onClose();
      return;
    }
    const regions = regionsForLayout(bounds, fill.layoutId);
    const match = regions.find((item) => item.id === regionId);
    if (!match || fill.occupied[match.id]) return;
    snapApp(otherId, match, bounds);
    const occupied = { ...fill.occupied, [match.id]: otherId };
    const nextEmpty = firstEmptyRegionId(fill.layoutId, occupied);
    const remainingApps = catalog.filter(
      (app) => app.id !== appId && apps[app.id]?.open && !Object.values(occupied).includes(app.id),
    );
    const allFilled = regions.every((item) => occupied[item.id]);
    if (allFilled || remainingApps.length === 0) {
      onClose();
      return;
    }
    setFill({ layoutId: fill.layoutId, occupied, selectedRegionId: nextEmpty });
  };

  const previewBounds = { width: 72, height: 48 };
  const fillPreviewBounds = { width: 168, height: 108 };

  return (
    <div
      className="desktop-snap-layouts"
      role="dialog"
      aria-label={t("desktop.snapLayouts")}
      data-testid="desktop-snap-layouts"
      data-phase={fill ? "fill" : "pick"}
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
    >
      {fill ? (
        <div className="desktop-snap-fill">
          <p className="desktop-snap-fill-hint">{t("desktop.snapFillHint")}</p>
          <SnapLayoutPreview
            layoutId={fill.layoutId}
            bounds={fillPreviewBounds}
            occupied={fill.occupied}
            catalog={catalog}
            selectedRegionId={fill.selectedRegionId}
            onSelectEmpty={(region) => setFill({ ...fill, selectedRegionId: region.id })}
          />
          <div className="desktop-snap-fill-apps" role="list" data-testid="desktop-snap-fill-apps">
            {candidates.length === 0 ? (
              <p className="desktop-snap-fill-empty">{t("desktop.snapFillNoApps")}</p>
            ) : (
              candidates.map((app) => {
                const Icon = app.icon;
                return (
                  <button
                    key={app.id}
                    type="button"
                    role="listitem"
                    className="desktop-snap-fill-app"
                    data-testid="desktop-snap-fill-app"
                    data-app={app.id}
                    data-region={fill.selectedRegionId}
                    aria-label={t(app.labelKey)}
                    onClick={() => placeOther(fill.selectedRegionId, app.id)}
                  >
                    <span className="desktop-snap-fill-app-icon" aria-hidden>
                      <Icon />
                    </span>
                    <span className="desktop-snap-fill-app-name">{t(app.labelKey)}</span>
                  </button>
                );
              })
            )}
          </div>
          <button
            type="button"
            className="desktop-snap-fill-done"
            data-testid="desktop-snap-fill-done"
            onClick={onClose}
          >
            {t("desktop.snapFillDone")}
          </button>
        </div>
      ) : (
        <>
          <p className="desktop-snap-pick-hint">{t("desktop.snapPickHint")}</p>
          <div className="desktop-snap-layouts-grid">
            {DESKTOP_SNAP_LAYOUT_IDS.map((layoutId) => (
              <SnapLayoutPreview
                key={layoutId}
                layoutId={layoutId}
                bounds={previewBounds}
                onPickCell={(region) => placeCurrent(layoutId, region)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

type PreviewProps = {
  layoutId: DesktopSnapLayoutId;
  bounds: { width: number; height: number };
  occupied?: Partial<Record<string, DesktopAppId>>;
  catalog?: ReturnType<typeof getDesktopAppsForTarget>;
  selectedRegionId?: string;
  onSelectEmpty?: (region: SnapRegion) => void;
  onPickCell?: (region: SnapRegion) => void;
};

function SnapLayoutPreview({
  layoutId,
  bounds,
  occupied,
  catalog,
  selectedRegionId,
  onSelectEmpty,
  onPickCell,
}: PreviewProps) {
  const { t } = useTranslation("tools");
  const regions = regionsForLayout(bounds, layoutId);
  return (
    <div
      className="desktop-snap-layout"
      data-testid="desktop-snap-layout"
      data-layout={layoutId}
    >
      {regions.map((region) => {
        const occupant = occupied?.[region.id];
        const occupantApp = occupant ? catalog?.find((app) => app.id === occupant) : null;
        const OccupantIcon = occupantApp?.icon;
        const selected = !occupant && selectedRegionId === region.id;
        return (
          <div
            key={region.id}
            className={`desktop-snap-cell${occupant ? " is-occupied" : ""}${selected ? " is-selected" : ""}`}
            style={{
              left: `${(region.x / bounds.width) * 100}%`,
              top: `${(region.y / bounds.height) * 100}%`,
              width: `${(region.width / bounds.width) * 100}%`,
              height: `${(region.height / bounds.height) * 100}%`,
            }}
            data-testid="desktop-snap-cell"
            data-layout={layoutId}
            data-region={region.id}
            data-selected={selected ? "true" : "false"}
          >
            {occupant && OccupantIcon ? (
              <span className="desktop-snap-cell-occupied" title={t(occupantApp.labelKey)}>
                <OccupantIcon />
                <span className="desktop-snap-cell-occupied-name">{t(occupantApp.labelKey)}</span>
              </span>
            ) : onSelectEmpty ? (
              <button
                type="button"
                className="desktop-snap-cell-hit"
                aria-pressed={selected}
                aria-label={t("desktop.snapSelectRegion")}
                onClick={() => onSelectEmpty(region)}
              >
                {selected ? t("desktop.snapRegionSelected") : t("desktop.snapSelectRegion")}
              </button>
            ) : (
              <button
                type="button"
                className="desktop-snap-cell-hit"
                aria-label={`${layoutId}-${region.id}`}
                onClick={() => onPickCell?.(region)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
