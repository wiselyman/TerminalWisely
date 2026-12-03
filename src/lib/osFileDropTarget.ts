export type OsFileDropTarget =
  | { surface: "ssh"; sessionId: string }
  | { surface: "local" };

export type DragDropPlatform = "macos" | "windows" | "linux";

/**
 * macOS wry reports AppKit points (already CSS pixels).
 * Windows and Linux report physical pixels.
 */
export function dragDropClientPoint(
  position: { x: number; y: number },
  scaleFactor: number,
  platform: DragDropPlatform,
): { x: number; y: number } {
  if (platform === "macos") return { x: position.x, y: position.y };
  const scale = scaleFactor > 0 ? scaleFactor : 1;
  return { x: position.x / scale, y: position.y / scale };
}

/** Hit-test OS file drops: only Files accepts; Terminal and other chrome return null. */
export function resolveOsFileDropTarget(
  clientX: number,
  clientY: number,
): OsFileDropTarget | null {
  const hit = document.elementFromPoint(clientX, clientY);
  if (!hit) return null;

  const host = hit.closest<HTMLElement>("[data-os-drop-surface]");
  if (!host) return null;

  const surface = host.dataset.osDropSurface?.trim();
  if (surface === "local") {
    return { surface: "local" };
  }
  if (surface === "ssh") {
    const sessionId = host.dataset.osDropSession?.trim() ?? "";
    if (!sessionId) return null;
    return { surface: "ssh", sessionId };
  }
  return null;
}
