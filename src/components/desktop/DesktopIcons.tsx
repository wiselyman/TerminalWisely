import { useState } from "react";
import { Folder } from "lucide-react";
import { useTranslation } from "react-i18next";
import { desktopTargetKey } from "../../lib/desktopTarget";
import { useDesktopShortcutStore } from "../../stores/desktopShortcutStore";
import { useDesktopStore, type DesktopAppId } from "../../stores/desktopStore";
import { getDesktopAppsForTarget } from "./desktopApps";

const NO_SHORTCUTS: { path: string; name: string }[] = [];

export function DesktopIcons() {
  const { t } = useTranslation("tools");
  const apps = useDesktopStore((s) => s.apps);
  const target = useDesktopStore((s) => s.target);
  const toggleDockApp = useDesktopStore((s) => s.toggleDockApp);
  const launchApp = useDesktopStore((s) => s.launchApp);
  const targetKey = target ? desktopTargetKey(target) : null;
  const shortcuts = useDesktopShortcutStore((s) => (targetKey ? s.byTarget[targetKey] ?? NO_SHORTCUTS : NO_SHORTCUTS));
  const [menu, setMenu] = useState<{ x: number; y: number; path: string } | null>(null);

  return (
    <div
      className="host-desktop-icons"
      data-testid="host-desktop-empty"
      aria-label={t("desktop.iconsAria")}
    >
      {getDesktopAppsForTarget(target).map((app) => {
        const Icon = app.icon;
        const open = apps[app.id].open && !apps[app.id].minimized;
        return (
          <button
            key={app.id}
            type="button"
            className={`host-desktop-icon${open ? " is-open" : ""}`}
            data-testid={`desktop-icon-${app.id}`}
            onClick={() => toggleDockApp(app.id as DesktopAppId)}
          >
            <span className={`host-desktop-glyph is-${app.id}`}>
              <Icon />
            </span>
            <span className="host-desktop-icon-label">{t(app.labelKey)}</span>
          </button>
        );
      })}
      {shortcuts.map((shortcut) => (
        <button
          key={shortcut.path}
          type="button"
          className="host-desktop-icon"
          data-testid="desktop-shortcut"
          data-path={shortcut.path}
          onClick={() => {
            if (!targetKey) return;
            launchApp("files");
            useDesktopShortcutStore.getState().requestOpenFolder(targetKey, shortcut.path);
          }}
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setMenu({ x: event.clientX, y: event.clientY, path: shortcut.path });
          }}
        >
          <span className="host-desktop-glyph is-folder-shortcut">
            <Folder />
          </span>
          <span className="host-desktop-icon-label">{shortcut.name}</span>
        </button>
      ))}
      {menu && targetKey ? (
        <div
          className="terminal-fs-context-menu tab-context-menu"
          role="menu"
          style={{ position: "fixed", top: menu.y, left: menu.x, zIndex: 40 }}
        >
          <button
            type="button"
            role="menuitem"
            className="tab-context-menu-item"
            onClick={() => {
              useDesktopShortcutStore.getState().removeShortcut(targetKey, menu.path);
              setMenu(null);
            }}
          >
            {t("desktop.removeShortcut")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
