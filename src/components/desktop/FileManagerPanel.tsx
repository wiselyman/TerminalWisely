import { useTranslation } from "react-i18next";
import { LocalFsPanel } from "../LocalFsPanel";
import { DesktopAppWindow } from "./DesktopAppWindow";
import { LocalDesktopFileManager } from "./LocalDesktopFileManager";
import type { DesktopTarget } from "../../lib/desktopTarget";
import { useOsFileDropUpload } from "../../hooks/useOsFileDropUpload";

type Props = {
  target: DesktopTarget;
  sessionId?: string;
  sessionTitle?: string | null;
};

export function FileManagerPanel({ target, sessionId, sessionTitle }: Props) {
  const { t } = useTranslation("tools");
  const dropReady =
    target.kind === "local" || (target.kind === "ssh" && Boolean(sessionId));
  const hovering = useOsFileDropUpload(dropReady);
  const surface = target.kind === "local" ? "local" : "ssh";

  return (
    <DesktopAppWindow
      appId="files"
      title={t("desktop.appFiles")}
      subtitle={sessionTitle}
      panelTestId="host-file-manager-panel"
      floatTestId="host-file-manager-float"
      minimizeTestId="host-file-manager-minimize"
      maximizeTestId="host-file-manager-maximize"
      closeTestId="host-file-manager-close"
      bodyClassName="local-fs-float-body"
      showWindowTitle
    >
      <div
        className={`files-os-drop-host${hovering ? " is-os-drop-hover" : ""}`}
        data-os-drop-surface={surface}
        data-os-drop-session={sessionId ?? undefined}
        data-testid="files-os-drop-host"
      >
        {hovering ? (
          <div
            className="files-os-drop-overlay"
            data-testid="files-os-drop-overlay"
            aria-hidden
          >
            <p>
              {surface === "ssh"
                ? t("localFs.osDropHintUpload")
                : t("localFs.osDropHintCopy")}
            </p>
          </div>
        ) : null}
        {target.kind === "local" ? (
          <LocalDesktopFileManager />
        ) : sessionId ? (
          <LocalFsPanel
            sessionId={sessionId}
            sessionTitle={sessionTitle}
            presentation="embedded"
          />
        ) : null}
      </div>
    </DesktopAppWindow>
  );
}
