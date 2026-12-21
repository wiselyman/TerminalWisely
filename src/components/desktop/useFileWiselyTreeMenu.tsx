import { useCallback, useState, type FormEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import type { DesktopTarget } from "../../lib/desktopTarget";
import { formatAppError } from "../../lib/formatAppError";
import { isExtractableArchivePath } from "../../lib/archivePath";
import { invokeWithSudoRetry } from "../../lib/invokeWithSudoRetry";
import { isWindowsHost } from "../../lib/hostOs";
import { parentRemotePath } from "../../lib/localFsOps";
import {
  copyLocalPath,
  createLocalPath,
  deleteLocalPath,
  moveLocalPath,
  parentLocalPath,
  readLocalFilePrefix,
  renameLocalPath,
} from "../../lib/localFsApi";
import { queueLocalTerminalCommand } from "../../lib/localTerminalCommandBridge";
import { buildRunScriptCommand, isRunnableScriptPath } from "../../lib/runShellScript";
import { downloadRemotePath } from "../../lib/sessionDownload";
import { uploadLocalPathsToSession } from "../../lib/sessionUpload";
import { canSendPathToChat, sendRemotePathToChat } from "../../lib/aiEngineer/sendToChat";
import { readRemoteFilePrefix } from "../../lib/previewRemoteBytes";
import type { LocalFsEntry, PathSizeResult } from "../../types";
import { useDesktopStore } from "../../stores/desktopStore";
import { useDesktopShortcutStore } from "../../stores/desktopShortcutStore";
import { currentDesktopShortcutKey } from "../../lib/desktopShortcutKey";
import { LOCAL_FS_SESSION_ID, useLocalFsStore } from "../../stores/localFsStore";
import { useSessionStore } from "../../stores/sessionStore";
import { useToastStore } from "../../stores/toastStore";
import { LocalFsContextMenu, type LocalFsContextMenuProps } from "../LocalFsContextMenu";
import { PathSizeDialog } from "../PathSizeDialog";
import { TerminalFsDialog, type TerminalFsDialogMode } from "../TerminalFsDialog";

type LocalAction = "file" | "folder" | "rename" | "move";
type MenuState =
  | { kind: "entry"; x: number; y: number; entry: LocalFsEntry; shebang: string | null }
  | { kind: "background"; x: number; y: number; path: string };

function copyNameFor(entry: LocalFsEntry) {
  const extensionIndex = entry.name.lastIndexOf(".");
  return extensionIndex > 0
    ? `${entry.name.slice(0, extensionIndex)} copy${entry.name.slice(extensionIndex)}`
    : `${entry.name} copy`;
}

export function useFileWiselyTreeMenu(options: {
  target: DesktopTarget;
  onOpen: (path: string) => void;
  onRefresh: () => void;
}) {
  const { target, onOpen, onRefresh } = options;
  const { t } = useTranslation(["tools", "terminal", "common"]);
  const sessionId = target.kind === "ssh" ? target.sessionId : null;
  const clipboardSession = sessionId ?? LOCAL_FS_SESSION_ID;
  const clipboard = useLocalFsStore((state) => state.clipboard);
  const setClipboard = useLocalFsStore((state) => state.setClipboard);
  const launchApp = useDesktopStore((state) => state.launchApp);
  const openSendTo = useSessionStore((state) => state.openSendTo);
  const pushToast = useToastStore((state) => state.pushToast);

  const [menu, setMenu] = useState<MenuState | null>(null);
  const [localAction, setLocalAction] = useState<{
    action: LocalAction;
    entry?: LocalFsEntry;
    parentPath: string;
    value: string;
  } | null>(null);
  const [sshDialog, setSshDialog] = useState<{
    mode: TerminalFsDialogMode;
    path: string;
    kind: "file" | "directory";
  } | null>(null);
  const [pathSizeDialog, setPathSizeDialog] = useState<{
    path: string;
    loading: boolean;
    result: PathSizeResult | null;
    error: string | null;
  } | null>(null);

  const canPaste = Boolean(
    clipboard && clipboard.sessionId === clipboardSession && clipboard.paths.length,
  );

  const refreshAfter = useCallback(() => {
    onRefresh();
  }, [onRefresh]);

  const pasteInto = useCallback(async (destDir: string) => {
    if (!clipboard || clipboard.sessionId !== clipboardSession || !clipboard.paths.length) return;
    try {
      if (sessionId === null) {
        for (const source of clipboard.paths) {
          if (clipboard.op === "cut") await moveLocalPath(source, destDir);
          else await copyLocalPath(source, destDir);
        }
      } else {
        for (const path of clipboard.paths) {
          if (clipboard.op === "cut") {
            await invokeWithSudoRetry(
              (sudoPassword) =>
                invoke("move_path", {
                  request: {
                    session_id: sessionId,
                    path,
                    dest_dir: destDir,
                    sudo_password: sudoPassword ?? null,
                  },
                }),
              { action: t("terminal:moveToDir"), path },
            );
          } else {
            await invokeWithSudoRetry(
              (sudoPassword) =>
                invoke("copy_path", {
                  request: {
                    session_id: sessionId,
                    path,
                    dest_dir: destDir,
                    sudo_password: sudoPassword ?? null,
                  },
                }),
              { action: t("terminal:copyItem"), path },
            );
          }
        }
      }
      if (clipboard.op === "cut") setClipboard(null);
      refreshAfter();
    } catch (error) {
      pushToast(formatAppError(error), false);
    }
  }, [clipboard, clipboardSession, pushToast, refreshAfter, sessionId, setClipboard, t]);

  const duplicateEntry = useCallback(async (entry: LocalFsEntry) => {
    try {
      if (sessionId === null) {
        await copyLocalPath(entry.path, parentLocalPath(entry.path), copyNameFor(entry));
      } else {
        await invoke("duplicate_path", {
          request: { session_id: sessionId, path: entry.path, sudo_password: null },
        });
      }
      refreshAfter();
    } catch (error) {
      pushToast(formatAppError(error), false);
    }
  }, [pushToast, refreshAfter, sessionId]);

  const deleteEntry = useCallback(async (entry: LocalFsEntry) => {
    const label = entry.name;
    if (!window.confirm(t("localFs.deleteConfirmLocal", { name: label }))) return;
    try {
      if (sessionId === null) {
        await deleteLocalPath(entry.path);
        refreshAfter();
        return;
      }
      setSshDialog({
        mode: "delete",
        path: entry.path,
        kind: entry.kind === "directory" ? "directory" : "file",
      });
    } catch (error) {
      pushToast(formatAppError(error), false);
    }
  }, [pushToast, refreshAfter, sessionId, t]);

  const submitLocalAction = useCallback(async (event: FormEvent) => {
    event.preventDefault();
    if (!localAction) return;
    try {
      if (localAction.action === "file" || localAction.action === "folder") {
        await createLocalPath(
          localAction.parentPath,
          localAction.value,
          localAction.action === "file" ? "file" : "directory",
        );
      } else if (localAction.action === "rename" && localAction.entry) {
        await renameLocalPath(localAction.entry.path, localAction.value);
      } else if (localAction.action === "move" && localAction.entry) {
        await moveLocalPath(localAction.entry.path, localAction.value);
      }
      setLocalAction(null);
      refreshAfter();
    } catch (error) {
      pushToast(formatAppError(error), false);
    }
  }, [localAction, pushToast, refreshAfter]);

  const openEntryMenu = useCallback(async (event: ReactMouseEvent, entry: LocalFsEntry) => {
    event.preventDefault();
    event.stopPropagation();
    let shebang: string | null = null;
    if (entry.kind === "file") {
      try {
        shebang = sessionId === null
          ? await readLocalFilePrefix(entry.path)
          : await readRemoteFilePrefix(sessionId, entry.path);
      } catch {
        /* Keep ordinary file actions when header probing fails. */
      }
    }
    setMenu({ kind: "entry", x: event.clientX, y: event.clientY, entry, shebang });
  }, [sessionId]);

  const openBackgroundMenu = useCallback((event: ReactMouseEvent, path: string) => {
    event.preventDefault();
    event.stopPropagation();
    setMenu({ kind: "background", x: event.clientX, y: event.clientY, path });
  }, []);

  const menuProps: LocalFsContextMenuProps | null = menu
    ? menu.kind === "entry"
      ? {
          kind: "entry",
          x: menu.x,
          y: menu.y,
          entry: menu.entry,
          canPaste,
          onClose: () => setMenu(null),
          onCopyName: () => {
            void navigator.clipboard.writeText(menu.entry.name).catch((error) => pushToast(formatAppError(error), false));
          },
          onCopyPath: () => {
            void navigator.clipboard.writeText(menu.entry.path).catch((error) => pushToast(formatAppError(error), false));
          },
          onCopyItems: () => setClipboard({ sessionId: clipboardSession, op: "copy", paths: [menu.entry.path] }),
          onCutItems: () => setClipboard({ sessionId: clipboardSession, op: "cut", paths: [menu.entry.path] }),
          onPasteItems: canPaste
            ? () => {
                void pasteInto(
                  menu.entry.kind === "directory"
                    ? menu.entry.path
                    : sessionId === null
                      ? parentLocalPath(menu.entry.path)
                      : parentRemotePath(menu.entry.path),
                );
              }
            : undefined,
          onDuplicate: () => { void duplicateEntry(menu.entry); },
          onDownload: sessionId
            ? () => {
                void downloadRemotePath(
                  sessionId,
                  menu.entry.path,
                  menu.entry.kind === "directory" ? "directory" : "file",
                )
                  .then(() => pushToast(t("localFs.downloadOk"), true))
                  .catch((error) => pushToast(formatAppError(error), false));
              }
            : undefined,
          onUpload: sessionId && menu.entry.kind === "directory"
            ? () => {
                void (async () => {
                  try {
                    const { open } = await import("@tauri-apps/plugin-dialog");
                    const picked = await open({ multiple: true, title: t("terminal:uploadDialogTitle") });
                    if (picked == null) return;
                    const localPaths = Array.isArray(picked) ? picked : [picked];
                    if (!localPaths.length) return;
                    await uploadLocalPathsToSession(sessionId, localPaths, menu.entry.path);
                    pushToast(t("localFs.uploadOk"), true);
                    refreshAfter();
                  } catch (error) {
                    pushToast(formatAppError(error), false);
                  }
                })();
              }
            : undefined,
          onSendToRemote: sessionId
            ? () => {
                openSendTo({
                  fromSessionId: sessionId,
                  remotePath: menu.entry.path,
                  remotePaths: [menu.entry.path],
                });
              }
            : undefined,
          onAddToDesktop: menu.entry.kind === "directory"
            ? () => {
                useDesktopShortcutStore.getState().addShortcut(
                  currentDesktopShortcutKey(target),
                  menu.entry.path,
                  menu.entry.name,
                );
              }
            : undefined,
          onPreview: menu.entry.kind === "file" ? () => onOpen(menu.entry.path) : undefined,
          onOpenEditor: menu.entry.kind === "file" ? () => onOpen(menu.entry.path) : undefined,
          onRunInTerminal: menu.entry.kind === "file"
            ? (() => {
                const shell = sessionId ? "unix" : isWindowsHost() ? "powershell" : "unix";
                if (!isRunnableScriptPath(menu.entry.path, menu.entry.permissions, menu.shebang, shell)) return undefined;
                return () => {
                  const command = buildRunScriptCommand(menu.entry.path, menu.entry.permissions, menu.shebang, shell);
                  if (!command) return;
                  launchApp("terminal");
                  if (sessionId) {
                    void invoke("insert_terminal_command", {
                      request: { session_id: sessionId, command },
                    }).catch((error) => pushToast(formatAppError(error), false));
                  } else {
                    queueLocalTerminalCommand(command);
                  }
                };
              })()
            : undefined,
          onCompress: sessionId
            ? () => {
                void invokeWithSudoRetry(
                  (sudoPassword) =>
                    invoke("compress_path", {
                      request: {
                        session_id: sessionId,
                        path: menu.entry.path,
                        sudo_password: sudoPassword ?? null,
                      },
                    }),
                  { action: t("terminal:compress"), path: menu.entry.path },
                )
                  .then(() => {
                    pushToast(t("terminal:toastCompressed"), true);
                    refreshAfter();
                  })
                  .catch((error) => pushToast(formatAppError(error), false));
              }
            : undefined,
          onExtract: sessionId && isExtractableArchivePath(menu.entry.path)
            ? () => {
                void invokeWithSudoRetry(
                  (sudoPassword) =>
                    invoke("extract_archive", {
                      request: {
                        session_id: sessionId,
                        path: menu.entry.path,
                        sudo_password: sudoPassword ?? null,
                      },
                    }),
                  { action: t("terminal:extract"), path: menu.entry.path },
                )
                  .then(() => {
                    pushToast(t("terminal:toastExtracted"), true);
                    refreshAfter();
                  })
                  .catch((error) => pushToast(formatAppError(error), false));
              }
            : undefined,
          onRename: () => {
            if (sessionId === null) {
              setLocalAction({
                action: "rename",
                entry: menu.entry,
                parentPath: parentLocalPath(menu.entry.path),
                value: menu.entry.name,
              });
              return;
            }
            setSshDialog({
              mode: "rename",
              path: menu.entry.path,
              kind: menu.entry.kind === "directory" ? "directory" : "file",
            });
          },
          onDelete: () => { void deleteEntry(menu.entry); },
          onMove: () => {
            if (sessionId === null) {
              setLocalAction({
                action: "move",
                entry: menu.entry,
                parentPath: parentLocalPath(menu.entry.path),
                value: parentLocalPath(menu.entry.path),
              });
              return;
            }
            setSshDialog({
              mode: "move",
              path: menu.entry.path,
              kind: menu.entry.kind === "directory" ? "directory" : "file",
            });
          },
          onNewFile: menu.entry.kind === "directory"
            ? () => {
                if (sessionId === null) {
                  setLocalAction({ action: "file", parentPath: menu.entry.path, value: "" });
                  return;
                }
                setSshDialog({ mode: "createFile", path: menu.entry.path, kind: "directory" });
              }
            : undefined,
          onNewFolder: menu.entry.kind === "directory"
            ? () => {
                if (sessionId === null) {
                  setLocalAction({ action: "folder", parentPath: menu.entry.path, value: "" });
                  return;
                }
                setSshDialog({ mode: "createDir", path: menu.entry.path, kind: "directory" });
              }
            : undefined,
          onViewSize: sessionId && menu.entry.kind === "directory"
            ? () => {
                setPathSizeDialog({ path: menu.entry.path, loading: true, result: null, error: null });
                void invokeWithSudoRetry<PathSizeResult>(
                  (sudoPassword) =>
                    invoke<PathSizeResult>("get_path_size", {
                      request: {
                        session_id: sessionId,
                        path: menu.entry.path,
                        sudo_password: sudoPassword ?? null,
                      },
                    }),
                  { action: t("terminal:viewSize"), path: menu.entry.path },
                )
                  .then((result) => setPathSizeDialog({ path: menu.entry.path, loading: false, result, error: null }))
                  .catch((error) => setPathSizeDialog({
                    path: menu.entry.path,
                    loading: false,
                    result: null,
                    error: formatAppError(error),
                  }));
              }
            : undefined,
          onSendToChat: sessionId
            && menu.entry.kind === "file"
            && canSendPathToChat(menu.entry.path, menu.entry.size_bytes)
            ? () => {
                void sendRemotePathToChat(
                  sessionId,
                  menu.entry.path,
                  useSessionStore.getState().tabs.find((tab) => tab.id === sessionId)?.server_id ?? undefined,
                );
              }
            : undefined,
        }
      : {
          kind: "background",
          x: menu.x,
          y: menu.y,
          canPaste,
          onClose: () => setMenu(null),
          onRefresh: () => refreshAfter(),
          onUploadLocal: sessionId
            ? () => {
                void (async () => {
                  try {
                    const { open } = await import("@tauri-apps/plugin-dialog");
                    const picked = await open({ multiple: true, title: t("terminal:uploadDialogTitle") });
                    if (picked == null) return;
                    const localPaths = Array.isArray(picked) ? picked : [picked];
                    if (!localPaths.length) return;
                    await uploadLocalPathsToSession(sessionId, localPaths, menu.path);
                    pushToast(t("localFs.uploadOk"), true);
                    refreshAfter();
                  } catch (error) {
                    pushToast(formatAppError(error), false);
                  }
                })();
              }
            : undefined,
          onNewFile: () => {
            if (sessionId === null) {
              setLocalAction({ action: "file", parentPath: menu.path, value: "" });
              return;
            }
            setSshDialog({ mode: "createFile", path: menu.path, kind: "directory" });
          },
          onNewFolder: () => {
            if (sessionId === null) {
              setLocalAction({ action: "folder", parentPath: menu.path, value: "" });
              return;
            }
            setSshDialog({ mode: "createDir", path: menu.path, kind: "directory" });
          },
          onPasteItems: canPaste ? () => { void pasteInto(menu.path); } : undefined,
        }
    : null;

  const chrome: ReactNode = (
    <>
      {menuProps ? <LocalFsContextMenu {...menuProps} /> : null}
      {localAction ? (
        <form
          className="editorwisely-tree-action-form"
          role="dialog"
          aria-label={t(`localFs.${localAction.action}LocalTitle`)}
          data-testid="editorwisely-tree-action-form"
          onSubmit={submitLocalAction}
        >
          <input
            autoFocus
            data-testid="editorwisely-tree-action-input"
            aria-label={localAction.action === "move" ? t("localFs.destinationLocal") : t("localFs.newName")}
            value={localAction.value}
            onChange={(event) => setLocalAction({ ...localAction, value: event.target.value })}
            placeholder={localAction.action === "move" ? t("localFs.destinationLocal") : t("localFs.newName")}
          />
          <button type="submit">{t("common:save")}</button>
          <button type="button" onClick={() => setLocalAction(null)}>{t("common:cancel")}</button>
        </form>
      ) : null}
      {sshDialog && sessionId ? (
        <TerminalFsDialog
          mode={sshDialog.mode}
          sessionId={sessionId}
          path={sshDialog.path}
          pathKind={sshDialog.kind}
          onClose={() => setSshDialog(null)}
          onCommitted={() => {
            setSshDialog(null);
            refreshAfter();
          }}
        />
      ) : null}
      {pathSizeDialog ? (
        <PathSizeDialog
          path={pathSizeDialog.path}
          pathKind="directory"
          loading={pathSizeDialog.loading}
          result={pathSizeDialog.result}
          error={pathSizeDialog.error}
          onClose={() => setPathSizeDialog(null)}
        />
      ) : null}
    </>
  );

  return {
    contextTargetPath: menu?.kind === "entry" ? menu.entry.path : null,
    openEntryMenu,
    openBackgroundMenu,
    chrome,
  };
}
