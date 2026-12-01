import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeftToLine,
  ArrowRightToLine,
  CopyX,
  SquareX,
  X,
} from "lucide-react";
import { isSyntheticTerminalMouseEvent } from "../lib/terminalSelectionDrag";
import { ContextMenuItem } from "./ContextMenuItem";

interface TabContextMenuProps {
  x: number;
  y: number;
  tabIndex: number;
  tabCount: number;
  onClose: () => void;
  onCloseTab: () => void;
  onCloseOthers: () => void;
  onCloseLeft: () => void;
  onCloseRight: () => void;
  onCloseAll?: () => void;
}

const MENU_WIDTH = 220;

function clampMenuLeft(left: number) {
  return Math.min(Math.max(8, left), window.innerWidth - MENU_WIDTH - 8);
}

export function TabContextMenu({
  x,
  y,
  tabIndex,
  tabCount,
  onClose,
  onCloseTab,
  onCloseOthers,
  onCloseLeft,
  onCloseRight,
  onCloseAll,
}: TabContextMenuProps) {
  const { t } = useTranslation("shell");
  const menuRef = useRef<HTMLDivElement>(null);
  const openedAtRef = useRef(0);

  useEffect(() => {
    openedAtRef.current = performance.now();

    const isNearOpenPoint = (event: MouseEvent) =>
      Math.hypot(event.clientX - x, event.clientY - y) <= 8;

    const onDismiss = (event: MouseEvent) => {
      if (isSyntheticTerminalMouseEvent(event)) return;
      if (event.button !== 0) return;
      const elapsed = performance.now() - openedAtRef.current;
      if (elapsed < 900 && isNearOpenPoint(event)) return;
      if (menuRef.current?.contains(event.target as Node)) return;
      onClose();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    let disposed = false;
    const timer = window.setTimeout(() => {
      if (disposed) return;
      document.addEventListener("mousedown", onDismiss, true);
      document.addEventListener("click", onDismiss, true);
      document.addEventListener("keydown", onKeyDown);
    }, 0);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onDismiss, true);
      document.removeEventListener("click", onDismiss, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, x, y]);

  const hasLeft = tabIndex > 0;
  const hasRight = tabIndex >= 0 && tabIndex < tabCount - 1;
  const hasOthers = tabCount > 1;

  return createPortal(
    <div
      ref={menuRef}
      className="tab-context-menu"
      role="menu"
      aria-label={t("tabContextMenuAria")}
      style={{
        top: y + 6,
        left: clampMenuLeft(x),
        width: MENU_WIDTH,
      }}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <ContextMenuItem
        icon={X}
        data-testid="tab-menu-close"
        onClick={() => {
          onCloseTab();
          onClose();
        }}
      >
        {t("closeTab")}
      </ContextMenuItem>
      <ContextMenuItem
        icon={CopyX}
        data-testid="tab-menu-close-others"
        disabled={!hasOthers}
        onClick={() => {
          onCloseOthers();
          onClose();
        }}
      >
        {t("closeOthers")}
      </ContextMenuItem>
      <ContextMenuItem
        icon={ArrowLeftToLine}
        data-testid="tab-menu-close-left"
        disabled={!hasLeft}
        onClick={() => {
          onCloseLeft();
          onClose();
        }}
      >
        {t("closeLeft")}
      </ContextMenuItem>
      <ContextMenuItem
        icon={ArrowRightToLine}
        data-testid="tab-menu-close-right"
        disabled={!hasRight}
        onClick={() => {
          onCloseRight();
          onClose();
        }}
      >
        {t("closeRight")}
      </ContextMenuItem>
      {onCloseAll ? <ContextMenuItem
        icon={SquareX}
        data-testid="tab-menu-close-all"
        onClick={() => {
          onCloseAll();
          onClose();
        }}
      >
        {t("closeAll")}
      </ContextMenuItem> : null}
    </div>,
    document.body,
  );
}
