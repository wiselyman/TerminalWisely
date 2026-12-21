import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { createPortal } from "react-dom";
import {
  Archive,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  FilePlus,
  FolderArchive,
  FolderInput,
  FolderPlus,
  Monitor,
  HardDrive,
  MessageSquare,
  Pencil,
  RefreshCw,
  SquareTerminal,
  Scissors,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import type { LocalFsEntry } from "../types";
import { isExtractableArchivePath } from "../lib/archivePath";
import {
  visibleEntryMenuGroups,
  type LocalFsEntryMenuItemId,
} from "../lib/localFsContextMenuGroups";
import { ContextMenuItem } from "./ContextMenuItem";

const MENU_WIDTH = 236;
const MENU_MARGIN = 8;

function clampMenuLeft(left: number) {
  return Math.min(
    Math.max(MENU_MARGIN, left),
    window.innerWidth - MENU_WIDTH - MENU_MARGIN,
  );
}

function computeMenuPosition(x: number, y: number, menuHeight: number) {
  const left = clampMenuLeft(x);
  let top = y + 6;
  if (top + menuHeight > window.innerHeight - MENU_MARGIN) {
    top = Math.max(MENU_MARGIN, y - menuHeight - 6);
  }
  return { top, left };
}

type EntryMenuProps = {
  kind: "entry";
  x: number;
  y: number;
  entry: LocalFsEntry;
  canPaste: boolean;
  onClose: () => void;
  onCopyName: () => void;
  onCopyPath: () => void;
  onCopyItems: () => void;
  onCutItems: () => void;
  onPasteItems?: () => void;
  onDuplicate: () => void;
  onDownload?: () => void;
  onUpload?: () => void;
  onSendToRemote?: () => void;
  onPreview?: () => void;
  onOpenEditor?: () => void;
  onRunInTerminal?: () => void;
  onCompress?: () => void;
  onExtract?: () => void;
  onRename: () => void;
  onDelete: () => void;
  onMove: () => void;
  onNewFile?: () => void;
  onNewFolder?: () => void;
  onViewSize?: () => void;
  onSendToChat?: () => void;
  onAddToDesktop?: () => void;
};

type BackgroundMenuProps = {
  kind: "background";
  x: number;
  y: number;
  canPaste: boolean;
  onClose: () => void;
  onRefresh: () => void;
  onUploadLocal?: () => void;
  onNewFile: () => void;
  onNewFolder: () => void;
  onPasteItems?: () => void;
};

export type LocalFsContextMenuProps = EntryMenuProps | BackgroundMenuProps;

function MenuSeparator() {
  return <div className="tab-context-menu-separator" role="separator" />;
}

export function LocalFsContextMenu(props: LocalFsContextMenuProps) {
  const { t } = useTranslation(["tools", "terminal"]);
  const menuRef = useRef<HTMLDivElement>(null);
  const openedAtRef = useRef(0);
  const [position, setPosition] = useState(() =>
    computeMenuPosition(props.x, props.y, 320),
  );

  const pathKind =
    props.kind === "entry" && props.entry.kind === "directory"
      ? "directory"
      : "file";
  const showExtract =
    props.kind === "entry" &&
    pathKind === "file" &&
    !!props.onExtract &&
    isExtractableArchivePath(props.entry.path);

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const next = computeMenuPosition(props.x, props.y, el.offsetHeight);
    setPosition((prev) =>
      prev.top === next.top && prev.left === next.left ? prev : next,
    );
  }, [props.x, props.y]);

  useEffect(() => {
    openedAtRef.current = performance.now();
    window.getSelection()?.removeAllRanges();

    const isNearOpenPoint = (event: MouseEvent) =>
      Math.hypot(event.clientX - props.x, event.clientY - props.y) <= 8;

    const swallowPointer = (event: MouseEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };

    const onDismiss = (event: MouseEvent) => {
      if (event.button !== 0) return;
      const elapsed = performance.now() - openedAtRef.current;
      // Trackpad right-click often emits a companion left click at the same point.
      if (elapsed < 250 && isNearOpenPoint(event)) {
        swallowPointer(event);
        return;
      }
      if (menuRef.current?.contains(event.target as Node)) return;
      // Closing click must not start a text selection under the menu.
      swallowPointer(event);
      window.getSelection()?.removeAllRanges();
      props.onClose();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") props.onClose();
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
  }, [props.onClose, props.x, props.y]);

  const run = (action: () => void) => {
    action();
    props.onClose();
  };

  const renderEntryItem = (id: LocalFsEntryMenuItemId): ReactNode => {
    if (props.kind !== "entry") return null;
    switch (id) {
      case "copyName":
        return (
          <ContextMenuItem key={id} icon={Copy} onClick={() => run(props.onCopyName)}>
            {t("terminal:copyName")}
          </ContextMenuItem>
        );
      case "copyPath":
        return (
          <ContextMenuItem key={id} icon={ClipboardCopy} onClick={() => run(props.onCopyPath)}>
            {t("terminal:copyPath")}
          </ContextMenuItem>
        );
      case "copy":
        return (
          <ContextMenuItem key={id} icon={Copy} onClick={() => run(props.onCopyItems)}>
            {t("terminal:copyItem")}
          </ContextMenuItem>
        );
      case "cut":
        return (
          <ContextMenuItem key={id} icon={Scissors} onClick={() => run(props.onCutItems)}>
            {t("terminal:cutItem")}
          </ContextMenuItem>
        );
      case "paste":
        return props.onPasteItems ? (
          <ContextMenuItem key={id} icon={ClipboardPaste} onClick={() => run(props.onPasteItems!)}>
            {t("terminal:pasteItem")}
          </ContextMenuItem>
        ) : null;
      case "duplicate":
        return (
          <ContextMenuItem key={id} icon={Copy} onClick={() => run(props.onDuplicate)}>
            {t("terminal:duplicateItem")}
          </ContextMenuItem>
        );
      case "sendToChat":
        return props.onSendToChat ? (
          <ContextMenuItem key={id} icon={MessageSquare} onClick={() => run(props.onSendToChat!)}>
            {t("terminal:sendToChat")}
          </ContextMenuItem>
        ) : null;
      case "newFolder":
        return props.onNewFolder ? (
          <ContextMenuItem key={id} icon={FolderPlus} onClick={() => run(props.onNewFolder!)}>
            {t("terminal:newFolder")}
          </ContextMenuItem>
        ) : null;
      case "newFile":
        return props.onNewFile ? (
          <ContextMenuItem key={id} icon={FilePlus} onClick={() => run(props.onNewFile!)}>
            {t("terminal:newFile")}
          </ContextMenuItem>
        ) : null;
      case "download":
        return props.onDownload ? (
          <ContextMenuItem key={id} icon={Download} onClick={() => run(props.onDownload!)}>
            {pathKind === "directory" ? t("terminal:downloadFolder") : t("terminal:downloadFile")}
          </ContextMenuItem>
        ) : null;
      case "upload":
        return props.onUpload ? (
          <ContextMenuItem key={id} icon={Upload} onClick={() => run(props.onUpload!)}>
            {t("terminal:upload")}
          </ContextMenuItem>
        ) : null;
      case "sendToRemote":
        return props.onSendToRemote ? (
          <ContextMenuItem key={id} icon={Send} onClick={() => run(props.onSendToRemote!)}>
            {t("terminal:sendToRemote")}
          </ContextMenuItem>
        ) : null;
      case "preview":
        return props.onPreview ? (
          <ContextMenuItem key={id} icon={Eye} onClick={() => run(props.onPreview!)}>
            {t("terminal:editAndPreview")}
          </ContextMenuItem>
        ) : null;
      case "openEditor":
        return props.onOpenEditor ? (
          <ContextMenuItem key={id} icon={Pencil} onClick={() => run(props.onOpenEditor!)}>
            {t("tools:editor.openWith")}
          </ContextMenuItem>
        ) : null;
      case "runInTerminal":
        return props.onRunInTerminal ? (
          <ContextMenuItem key={id} icon={SquareTerminal} onClick={() => run(props.onRunInTerminal!)}>
            {t("terminal:runInTerminal")}
          </ContextMenuItem>
        ) : null;
      case "compress":
        return props.onCompress ? (
          <ContextMenuItem key={id} icon={Archive} onClick={() => run(props.onCompress!)}>
            {t("terminal:compress")}
          </ContextMenuItem>
        ) : null;
      case "extract":
        return props.onExtract ? (
          <ContextMenuItem key={id} icon={FolderArchive} onClick={() => run(props.onExtract!)}>
            {t("terminal:extract")}
          </ContextMenuItem>
        ) : null;
      case "rename":
        return (
          <ContextMenuItem key={id} icon={Pencil} onClick={() => run(props.onRename)}>
            {t("terminal:rename")}
          </ContextMenuItem>
        );
      case "move":
        return (
          <ContextMenuItem key={id} icon={FolderInput} onClick={() => run(props.onMove)}>
            {t("terminal:moveToDir")}
          </ContextMenuItem>
        );
      case "delete":
        return (
          <ContextMenuItem key={id} icon={Trash2} danger onClick={() => run(props.onDelete)}>
            {t("terminal:delete")}
          </ContextMenuItem>
        );
      case "viewSize":
        return props.onViewSize ? (
          <ContextMenuItem key={id} icon={HardDrive} onClick={() => run(props.onViewSize!)}>
            {t("terminal:viewSize")}
          </ContextMenuItem>
        ) : null;
      case "addToDesktop":
        return props.onAddToDesktop ? (
          <ContextMenuItem key={id} icon={Monitor} onClick={() => run(props.onAddToDesktop!)}>
            {t("localFs.addToDesktop")}
          </ContextMenuItem>
        ) : null;
    }
  };

  const menu =
    props.kind === "background" ? (
      <>
        <ContextMenuItem icon={FolderPlus} onClick={() => run(props.onNewFolder)}>
          {t("terminal:newFolder")}
        </ContextMenuItem>
        <ContextMenuItem icon={FilePlus} onClick={() => run(props.onNewFile)}>
          {t("terminal:newFile")}
        </ContextMenuItem>
        {props.canPaste && props.onPasteItems ? (
          <ContextMenuItem icon={ClipboardPaste} onClick={() => run(props.onPasteItems!)}>
            {t("terminal:pasteItem")}
          </ContextMenuItem>
        ) : null}
        <MenuSeparator />
        {props.onUploadLocal ? (
          <ContextMenuItem icon={Upload} onClick={() => run(props.onUploadLocal!)}>
            {t("terminal:upload")}
          </ContextMenuItem>
        ) : null}
        <ContextMenuItem icon={RefreshCw} onClick={() => run(props.onRefresh)}>
          {t("localFs.refresh")}
        </ContextMenuItem>
      </>
    ) : (
      <>
        {visibleEntryMenuGroups({
          pathKind,
          canPaste: props.canPaste && !!props.onPasteItems,
          hasUpload: !!props.onUpload,
          hasDownload: !!props.onDownload,
          hasSendToRemote: !!props.onSendToRemote,
          hasPreview: !!props.onPreview,
          hasOpenEditor: !!props.onOpenEditor,
          hasRunInTerminal: !!props.onRunInTerminal,
          hasCompress: !!props.onCompress,
          hasExtract: showExtract,
          hasNewFile: !!props.onNewFile,
          hasNewFolder: !!props.onNewFolder,
          hasViewSize: !!props.onViewSize,
          hasSendToChat: !!props.onSendToChat,
        }).map((group, index) => (
          <div key={group.id} data-menu-group={group.id}>
            {index > 0 ? <MenuSeparator /> : null}
            {group.items.map((itemId) => renderEntryItem(itemId))}
          </div>
        ))}
      </>
    );

  return createPortal(
    <div
      ref={menuRef}
      className="terminal-fs-context-menu tab-context-menu local-fs-context-menu"
      role="menu"
      aria-label={t("localFs.contextMenuAria")}
      style={{
        top: position.top,
        left: position.left,
        width: MENU_WIDTH,
      }}
      onMouseDown={(event) => event.stopPropagation()}
    >
      {menu}
    </div>,
    document.body,
  );
}
