import type { ReactNode } from "react";
import { keptPreviewMounts } from "../../lib/fileWiselyOfficeKeep";

/** Active preview is shown. Warm PDFs stay mounted but hidden; other viewers leave the document. */
export function FileWiselyKeptPreviews({
  paths,
  activePath,
  showPreviews,
  warmPdfPaths = [],
  renderPath,
}: {
  paths: readonly string[];
  activePath: string | null;
  showPreviews: boolean;
  warmPdfPaths?: readonly string[];
  renderPath: (path: string, visible: boolean) => ReactNode;
}) {
  return keptPreviewMounts(paths, activePath, showPreviews, warmPdfPaths).flatMap((mount) => (
    mount.mounted ? [
      <div
        key={mount.path}
        className="filewisely-kept-preview"
        hidden={!mount.visible}
        aria-hidden={!mount.visible}
      >
        {renderPath(mount.path, mount.visible)}
      </div>,
    ] : []
  ));
}
