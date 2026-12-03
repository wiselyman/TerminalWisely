import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { localOsId } from "./hostOs";
import {
  dragDropClientPoint,
  resolveOsFileDropTarget,
  type DragDropPlatform,
  type OsFileDropTarget,
} from "./osFileDropTarget";

export type OsFileDropHandlers = {
  onHoverChange?: (active: boolean) => void;
  onDrop: (target: OsFileDropTarget, paths: string[]) => void | Promise<void>;
};

function platformId(): DragDropPlatform {
  const id = localOsId();
  if (id === "macos" || id === "windows") return id;
  return "linux";
}

/** Subscribe to Tauri OS file drops on the current webview; returns unlisten. */
export async function startOsFileDropListener(
  handlers: OsFileDropHandlers,
): Promise<() => void> {
  const webview = getCurrentWebview();
  const win = getCurrentWindow();
  let scale = await win
    .scaleFactor()
    .catch(() => window.devicePixelRatio || 1);
  let hovering = false;

  const setHover = (next: boolean) => {
    if (hovering === next) return;
    hovering = next;
    handlers.onHoverChange?.(next);
  };

  const unlistenScale =
    typeof win.onScaleChanged === "function"
      ? await win
          .onScaleChanged(({ payload }) => {
            if (payload.scaleFactor > 0) scale = payload.scaleFactor;
          })
          .catch(() => undefined)
      : undefined;

  const unlistenDrop = await webview.onDragDropEvent((event) => {
    const payload = event.payload;
    if (payload.type === "leave") {
      setHover(false);
      return;
    }

    const point = dragDropClientPoint(payload.position, scale, platformId());
    const target = resolveOsFileDropTarget(point.x, point.y);

    if (payload.type === "enter" || payload.type === "over") {
      setHover(Boolean(target));
      return;
    }

    if (payload.type === "drop") {
      setHover(false);
      if (!target || payload.paths.length === 0) return;
      void handlers.onDrop(target, payload.paths);
    }
  });

  return () => {
    setHover(false);
    void unlistenDrop();
    void unlistenScale?.();
  };
}
