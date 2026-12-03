import { useTranslation } from "react-i18next";
import { useDesktopStore } from "../../stores/desktopStore";
import { getDesktopAppsForTarget } from "./desktopApps";

type Props = {
  visible?: boolean;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  onFocus?: () => void;
  onBlur?: (event: React.FocusEvent<HTMLElement>) => void;
};

export function DesktopDock({
  visible = true,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
}: Props) {
  const { t } = useTranslation("tools");
  const apps = useDesktopStore((s) => s.apps);
  const target = useDesktopStore((s) => s.target);
  const toggleDockApp = useDesktopStore((s) => s.toggleDockApp);

  return (
    <nav
      className="host-desktop-dock"
      aria-label={t("desktop.dockAria")}
      data-testid="host-desktop-dock"
      data-visible={visible ? "true" : "false"}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {getDesktopAppsForTarget(target).map((app) => {
        const win = apps[app.id];
        const Icon = app.icon;
        const state = !win.open
          ? "idle"
          : win.minimized
            ? "minimized"
            : "open";
        return (
          <button
            key={app.id}
            type="button"
            className={`host-desktop-dock-app is-${state}`}
            data-testid={app.testId}
            data-state={state}
            title={t(app.labelKey)}
            aria-label={t(app.labelKey)}
            onClick={() => toggleDockApp(app.id)}
          >
            <span className={`host-desktop-glyph is-${app.id}`}>
              <Icon />
            </span>
            <span className="host-desktop-dock-label">{t(app.labelKey)}</span>
            {win.open ? (
              <span className="host-desktop-dock-dot" aria-hidden />
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
