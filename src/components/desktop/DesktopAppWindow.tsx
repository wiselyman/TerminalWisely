import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
  getDesktopSurfaceHost,
  subscribeDesktopSurfaceHost,
} from "../../lib/desktopSurfaceHost";
import {
  getDesktopChromeHost,
  subscribeDesktopChromeHost,
} from "../../lib/desktopChromeHost";
import {
  centerDesktopFrame,
  DESKTOP_RESIZE_EDGES,
  desktopWindowDragBounds,
  moveDesktopFrame,
  resizeDesktopFrame,
  type DesktopResizeEdge,
  type DesktopWindowFrame,
} from "../../lib/desktopWindowFrame";
import {
  useDesktopStore,
  type DesktopAppId,
} from "../../stores/desktopStore";
import {
  PreviewCloseIcon,
  PreviewMaximizeIcon,
  PreviewMinimizeIcon,
  PreviewRestoreIcon,
} from "../PreviewIcons";
import { DESKTOP_APPS } from "./desktopApps";
import { DesktopSnapLayoutsMenu } from "./DesktopSnapLayoutsMenu";
import { desktopAppFloatZ } from "../../lib/floatStacking";

const SNAP_LAYOUTS_HOVER_MS = 400;
const SNAP_LAYOUTS_LEAVE_MS = 160;

type Props = {
  appId: DesktopAppId;
  title: string;
  centerTitle?: ReactNode;
  /** Optional full-width row displayed directly below the app titlebar. */
  headerTabs?: ReactNode;
  subtitle?: string | null;
  /** Optional leading mark (e.g. Host Browser globe). */
  leading?: ReactNode;
  /** Optional app-specific controls rendered immediately before window controls. */
  headerActions?: ReactNode;
  /** Optional app-specific controls rendered before the centered title. */
  headerLeadingActions?: ReactNode;
  /** Optional control pinned after the leading mark and before the title. */
  headerStart?: ReactNode;
  /** Hide title/subtitle text; aria-label still uses `title`. */
  hideTitleText?: boolean;
  /** Show the app name in a normal floating window titlebar. */
  showWindowTitle?: boolean;
  panelTestId: string;
  floatTestId: string;
  minimizeTestId: string;
  maximizeTestId: string;
  closeTestId: string;
  bodyClassName?: string;
  onCloseRequest?: () => boolean | Promise<boolean>;
  /** Render this app's existing body inside another desktop window. */
  embedded?: boolean;
  embeddedTestId?: string;
  /** Initial float size. Other apps keep the shared 1120×760 default. */
  preferredFrame?: { width: number; height: number };
  /** Smallest size for this window. Other apps keep 480×320. */
  frameMin?: { width: number; height: number };
  children: ReactNode;
};

function surfaceBounds(surface: HTMLElement) {
  const rect = surface.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

function desktopDragBounds(surface: HTMLElement) {
  const surfaceRect = surface.getBoundingClientRect();
  const stageRect = surface.closest<HTMLElement>(".host-desktop-stage")?.getBoundingClientRect();
  return desktopWindowDragBounds(surfaceRect, stageRect ?? null);
}

export function DesktopAppWindow({
  appId,
  title,
  centerTitle,
  headerTabs,
  leading,
  headerActions,
  headerLeadingActions,
  headerStart,
  showWindowTitle = false,
  panelTestId,
  floatTestId,
  minimizeTestId,
  maximizeTestId,
  closeTestId,
  bodyClassName,
  onCloseRequest,
  embedded = false,
  embeddedTestId,
  preferredFrame,
  frameMin,
  children,
}: Props) {
  const { t } = useTranslation(["tools", "common"]);
  const win = useDesktopStore((s) => s.apps[appId]);
  const frame = useDesktopStore((s) => s.frames[appId]);
  const snapPlacement = useDesktopStore((s) => s.snapPlacements[appId]);
  const zIndex = useDesktopStore((s) => s.zIndexFor(appId));
  const minimizeApp = useDesktopStore((s) => s.minimizeApp);
  const closeApp = useDesktopStore((s) => s.closeApp);
  const setAppMaximized = useDesktopStore((s) => s.setAppMaximized);
  const setAppSnapped = useDesktopStore((s) => s.setAppSnapped);
  const setAppFrame = useDesktopStore((s) => s.setAppFrame);
  const focusApp = useDesktopStore((s) => s.focusApp);
  const [snapLayoutsOpen, setSnapLayoutsOpen] = useState(false);
  const snapHoverTimerRef = useRef<number | null>(null);
  const surface = useSyncExternalStore(
    subscribeDesktopSurfaceHost,
    getDesktopSurfaceHost,
    getDesktopSurfaceHost,
  );
  const chromeHost = useSyncExternalStore(
    subscribeDesktopChromeHost,
    getDesktopChromeHost,
    getDesktopChromeHost,
  );

  const clearSnapHoverTimer = () => {
    if (snapHoverTimerRef.current != null) {
      window.clearTimeout(snapHoverTimerRef.current);
      snapHoverTimerRef.current = null;
    }
  };

  const openSnapLayoutsSoon = () => {
    clearSnapHoverTimer();
    snapHoverTimerRef.current = window.setTimeout(() => {
      snapHoverTimerRef.current = null;
      setSnapLayoutsOpen(true);
    }, SNAP_LAYOUTS_HOVER_MS);
  };

  const closeSnapLayouts = () => {
    clearSnapHoverTimer();
    setSnapLayoutsOpen(false);
  };

  const scheduleCloseSnapLayouts = () => {
    clearSnapHoverTimer();
    snapHoverTimerRef.current = window.setTimeout(() => {
      snapHoverTimerRef.current = null;
      // Fill phase is dismissed by Esc / outside click, not by a leave after the first snap.
      if (document.querySelector('[data-testid="desktop-snap-layouts"][data-phase="fill"]')) return;
      setSnapLayoutsOpen(false);
    }, SNAP_LAYOUTS_LEAVE_MS);
  };

  const keepSnapLayoutsOpen = () => {
    clearSnapHoverTimer();
    setSnapLayoutsOpen(true);
  };

  useLayoutEffect(() => {
    if (embedded) return;
    if (!surface || !win.open || win.minimized || win.maximized || win.snapped || frame) return;
    const bounds = surfaceBounds(surface);
    if (bounds.width < 32 || bounds.height < 32) return;
    setAppFrame(appId, centerDesktopFrame(bounds, preferredFrame, frameMin));
  }, [
    appId,
    embedded,
    frame,
    frameMin,
    preferredFrame,
    setAppFrame,
    surface,
    win.maximized,
    win.minimized,
    win.open,
    win.snapped,
  ]);

  if (embedded) return (
    <div className={`desktop-app-embedded-body${bodyClassName ? ` ${bodyClassName}` : ""}`} data-testid={embeddedTestId}>
      {headerLeadingActions || headerTabs ? <div className="desktop-app-embedded-tabs">{headerLeadingActions}{headerTabs}</div> : null}
      {headerActions ? <div className="desktop-app-embedded-actions">{headerActions}</div> : null}
      {children}
    </div>
  );
  if (!win.open || win.minimized || !surface) return null;

  const maximized = win.maximized;
  const snapped = win.snapped && !!snapPlacement;
  const liveFrame: DesktopWindowFrame | null =
    maximized || snapped
      ? null
      : frame ??
        (() => {
          const bounds = surfaceBounds(surface);
          if (bounds.width < 32 || bounds.height < 32) return null;
          return centerDesktopFrame(bounds, preferredFrame, frameMin);
        })();
  if (!maximized && !snapped && !liveFrame) return null;

  const AppIcon = DESKTOP_APPS.find((app) => app.id === appId)?.icon;
  const mark = leading !== undefined ? leading : (AppIcon ? <AppIcon /> : null);
  const minimizeButton = (
    <button
      type="button"
      className="preview-toolbar-icon"
      data-testid={minimizeTestId}
      title={t("desktop.minimizeToDock")}
      aria-label={t("common:minimize")}
      onClick={() => minimizeApp(appId)}
    >
      <PreviewMinimizeIcon />
    </button>
  );
  const restoreControl = (
    <span
      className="desktop-snap-layouts-anchor"
      onMouseEnter={() => {
        if (snapLayoutsOpen) keepSnapLayoutsOpen();
        else openSnapLayoutsSoon();
      }}
      onMouseLeave={scheduleCloseSnapLayouts}
    >
      <button
        type="button"
        className="preview-toolbar-icon"
        data-testid={maximizeTestId}
        title={t(maximized || snapped ? "desktop.restore" : "desktop.maximize")}
        aria-label={t(maximized || snapped ? "desktop.restore" : "desktop.maximize")}
        aria-haspopup="dialog"
        aria-expanded={snapLayoutsOpen}
        onClick={() => {
          closeSnapLayouts();
          if (snapped) {
            setAppSnapped(appId, null);
            return;
          }
          setAppMaximized(appId, !maximized);
        }}
      >
        {maximized || snapped ? <PreviewRestoreIcon /> : <PreviewMaximizeIcon />}
      </button>
      {snapLayoutsOpen ? (
        <DesktopSnapLayoutsMenu appId={appId} onClose={closeSnapLayouts} />
      ) : null}
    </span>
  );
  const closeButton = (
    <button
      type="button"
      className="preview-toolbar-icon"
      data-testid={closeTestId}
      title={t("common:close")}
      aria-label={t("common:close")}
      onClick={async () => {
        if (onCloseRequest && !(await onCloseRequest())) return;
        closeApp(appId);
      }}
    >
      <PreviewCloseIcon />
    </button>
  );

  const header = (
    <header
      className={`preview-panel-head desktop-app-window-head is-compact${
        maximized ? " is-maximized" : ""
      }${snapped ? " is-snapped" : ""}${centerTitle ? " has-centered-title" : ""}${headerTabs ? " has-header-tabs" : ""}${showWindowTitle ? " has-visible-title" : ""}`}
      data-tauri-drag-region={maximized ? "" : undefined}
      onPointerDown={onDragStart}
    >
      {mark ? (
        <span
          className="desktop-app-window-leading"
          data-testid="desktop-app-window-leading"
          aria-hidden
        >
          {mark}
        </span>
      ) : null}
      {maximized ? (
        <>
          {showWindowTitle ? (
            <span
              className="desktop-app-window-maximized-title"
              data-testid="desktop-app-window-title"
            >
              {title}
            </span>
          ) : null}
          <span className="desktop-app-window-chip-actions">
            {restoreControl}
            {closeButton}
          </span>
        </>
      ) : null}
      {headerStart}
      {showWindowTitle && !maximized ? (
        <span className="desktop-app-window-title" data-testid="desktop-app-window-title">
          {title}
        </span>
      ) : null}
      {headerLeadingActions}
      {headerTabs}
      <div className="desktop-app-window-title-wrap is-spacer" aria-hidden />
      {centerTitle ? (
        <div className="desktop-app-window-centered-title">{centerTitle}</div>
      ) : null}
      <div className="preview-panel-actions desktop-app-window-actions">
        {headerActions}
        {maximized ? null : (
          <>
            {minimizeButton}
            {restoreControl}
            {closeButton}
          </>
        )}
      </div>
    </header>
  );


  const trackPointer = (
    event: ReactPointerEvent,
    onMove: (dx: number, dy: number, bounds: { width: number; height: number }) => void,
    boundsForMove = surfaceBounds,
  ) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    focusApp(appId);
    const originX = event.clientX;
    const originY = event.clientY;
    const move = (ev: PointerEvent) => {
      onMove(ev.clientX - originX, ev.clientY - originY, boundsForMove(surface));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  function onDragStart(event: ReactPointerEvent) {
    if (maximized || snapped || !liveFrame) return;
    if ((event.target as HTMLElement).closest("button, .desktop-snap-layouts, .desktop-snap-layouts-anchor")) return;
    const start = liveFrame;
    trackPointer(event, (dx, dy, bounds) => {
      setAppFrame(appId, moveDesktopFrame(start, dx, dy, bounds, frameMin));
    }, desktopDragBounds);
  }

  const onResizeStart = (edge: DesktopResizeEdge, event: ReactPointerEvent) => {
    if (maximized || snapped || !liveFrame) return;
    const start = liveFrame;
    trackPointer(event, (dx, dy, bounds) => {
      setAppFrame(appId, resizeDesktopFrame(start, edge, dx, dy, bounds, frameMin));
    });
  };

  const floatStyle = maximized
    ? { zIndex: desktopAppFloatZ(zIndex) }
    : snapped && snapPlacement
      ? {
          zIndex: desktopAppFloatZ(zIndex),
          left: `${snapPlacement.x * 100}%`,
          top: `${snapPlacement.y * 100}%`,
          width: `${snapPlacement.width * 100}%`,
          height: `${snapPlacement.height * 100}%`,
        }
      : liveFrame
        ? {
            zIndex: desktopAppFloatZ(zIndex),
            left: liveFrame.x,
            top: liveFrame.y,
            width: liveFrame.width,
            height: liveFrame.height,
          }
        : { zIndex: desktopAppFloatZ(zIndex) };

  return (
    <>
      {createPortal(
        <div
          className={`desktop-app-float${maximized ? " is-maximized" : ""}${snapped ? " is-snapped" : ""}`}
          data-testid={floatTestId}
          style={floatStyle}
          onMouseDown={() => focusApp(appId)}
        >
          <div
            className={`preview-float-window desktop-app-window${
              maximized ? " maximized" : ""
            }${snapped ? " is-snapped" : ""}`}
            role="dialog"
            aria-label={title}
            data-testid={panelTestId}
            data-maximized={maximized ? "true" : "false"}
            data-snapped={snapped ? "true" : "false"}
            data-chrome={maximized ? "promoted-titlebar" : "icon-title"}
          >
            {maximized ? null : header}
            <div
              className={`desktop-app-window-body ${bodyClassName ?? ""}`.trim()}
            >
              {children}
            </div>
          </div>
          {maximized || snapped
            ? null
            : DESKTOP_RESIZE_EDGES.map((edge) => (
                <div
                  key={edge}
                  className={`desktop-app-resize desktop-app-resize-${edge}`}
                  data-testid={`desktop-window-resize-${edge}`}
                  onPointerDown={(event) => onResizeStart(edge, event)}
                />
              ))}
        </div>,
        surface,
      )}
      {maximized && chromeHost
        ? createPortal(
            <div
              className="chrome-maximized-app-controls"
              data-testid="desktop-maximized-app-controls"
              data-tauri-drag-region=""
            >
              {header}
            </div>,
            chromeHost,
          )
        : null}
    </>
  );
}
