import type { ReactNode } from "react";
import { keptPreviewMounts } from "../../lib/fileWiselyOfficeKeep";

/** Mounts only the preview that is on screen. Inactive viewers leave the document. */
export function FileWiselyKeptPreviews({
  paths,
  activePath,
  showPreviews,
  renderPath,
}: {
  paths: readonly string[];
  activePath: string | null;
  showPreviews: boolean;
  renderPath: (path: string, visible: boolean) => ReactNode;
}) {
  return keptPreviewMounts(paths, activePath, showPreviews).flatMap((mount) => (
    mount.visible ? [
      <div key={mount.path} className="filewisely-kept-preview">
        {renderPath(mount.path, mount.visible)}
      </div>,
    ] : []
  ));
}
