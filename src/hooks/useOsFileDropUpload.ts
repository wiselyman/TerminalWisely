import { useEffect, useState } from "react";
import { copyLocalPath } from "../lib/localFsApi";
import { startOsFileDropListener } from "../lib/osFileDropListener";
import { uploadLocalPathsToSession } from "../lib/sessionUpload";
import { formatAppError } from "../lib/formatAppError";
import { useLocalFsStore } from "../stores/localFsStore";
import { useToastStore } from "../stores/toastStore";
import i18n from "../i18n";

/** Listen for Finder/Explorer drops onto the open Files window. */
export function useOsFileDropUpload(enabled: boolean): boolean {
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setHovering(false);
      return;
    }
    let cancelled = false;
    let stop: (() => void) | undefined;

    void startOsFileDropListener({
      onHoverChange: (active) => {
        if (!cancelled) setHovering(active);
      },
      onDrop: async (target, paths) => {
        const pushToast = useToastStore.getState().pushToast;
        const fs = useLocalFsStore.getState();
        const destDir = fs.getUploadDirectory();
        if (!destDir) {
          pushToast(formatAppError(new Error("No upload directory")), false);
          return;
        }
        try {
          if (target.surface === "ssh") {
            await uploadLocalPathsToSession(target.sessionId, paths, destDir);
            pushToast(i18n.t("tools:localFs.uploadOk"), true);
          } else {
            for (const localPath of paths) {
              await copyLocalPath(localPath, destDir);
            }
            pushToast(i18n.t("tools:localFs.importOk"), true);
          }
          void fs.reloadDirectory(destDir, { ensureExpanded: true });
        } catch (err) {
          pushToast(formatAppError(err), false);
        }
      },
    }).then((unlisten) => {
      if (cancelled) {
        unlisten();
        return;
      }
      stop = unlisten;
    }).catch((err) => {
      if (!cancelled) {
        useToastStore.getState().pushToast(formatAppError(err), false);
      }
    });

    return () => {
      cancelled = true;
      stop?.();
      setHovering(false);
    };
  }, [enabled]);

  return hovering;
}
