import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import { ArrowUp, ChevronDown, ChevronRight, Eye, EyeOff, Folder, FolderOpen, FoldVertical, RefreshCw } from "lucide-react";
import { LocalFsEntryIcon } from "../LocalFsIcons";
import { LocalFsPathBreadcrumb } from "../LocalFsPathBreadcrumb";
import { listLocalDirectory, listLocalRoots } from "../../lib/localFsApi";
import { desktopTargetKey, type DesktopTarget } from "../../lib/desktopTarget";
import {
  directoryNamesBetween,
  isSameOrDescendantPath,
  sortTreeEntries,
  treeRootForActivePath,
} from "../../lib/fileWiselyTree";
import type { ListLocalDirectoryResult, LocalFsEntry } from "../../types";
import { useSessionStore } from "../../stores/sessionStore";
import { useFileWiselyTreeMenu } from "./useFileWiselyTreeMenu";

/** A folder the user asked to browse; the nonce lets the same folder be requested again. */
export type TreeRootRequest = { path: string; nonce: number };

type Props = {
  target: DesktopTarget;
  activePath: string | null;
  onOpen: (path: string) => void;
  /** Synchronous click-frame hook so Workbench can paint opening feedback before async open. */
  onOpenIntent?: (path: string) => void;
  width?: number;
  requestedRoot?: TreeRootRequest | null;
  onChooseFolder?: (currentRoot: string | null) => void;
  headerLeading?: ReactNode;
};

/** The folder the tree asked for, the path the listing resolved it to, and its parent. */
type TreeRoot = { requested: string | null; path: string; parent: string | null };

const SHOW_HIDDEN_STORAGE_KEY = "filewisely.treeShowHidden.v1";

function readStoredShowHidden(): boolean {
  try {
    return globalThis.localStorage?.getItem(SHOW_HIDDEN_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function errorMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : String(reason);
}

function findDirectory(entries: LocalFsEntry[], name: string) {
  const directories = entries.filter((entry) => entry.kind === "directory");
  return directories.find((entry) => entry.name === name)
    ?? directories.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
}

export function EditorWiselyTree({ target, activePath, onOpen, onOpenIntent, width, requestedRoot, onChooseFolder, headerLeading }: Props) {
  const { t } = useTranslation("tools");
  const targetKey = desktopTargetKey(target);
  const sessionId = target.kind === "ssh" ? target.sessionId : null;
  const [roots, setRoots] = useState<string[] | null>(null);
  const [root, setRoot] = useState<TreeRoot | null>(null);
  const [rootError, setRootError] = useState<string | null>(null);
  const [entriesByPath, setEntriesByPath] = useState<Record<string, LocalFsEntry[]>>({});
  const [errorsByPath, setErrorsByPath] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<string[]>([]);
  const [loading, setLoading] = useState<string[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showHidden, setShowHidden] = useState(readStoredShowHidden);
  const entriesByPathRef = useRef<Record<string, LocalFsEntry[]>>({});
  const expandedRef = useRef<string[]>([]);
  const showHiddenRef = useRef(showHidden);
  const rootRef = useRef<TreeRoot | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const pendingRevealRef = useRef<string | null>(activePath);
  const followedActivePathRef = useRef<string | null>(null);
  const handledRootRequestRef = useRef<number | null>(requestedRoot?.nonce ?? null);
  // Bumped whenever the whole tree is replaced, so listings that started earlier are dropped.
  const generationRef = useRef(0);
  expandedRef.current = expanded;

  const collapseAll = useCallback(() => {
    setExpanded([]);
  }, []);

  const listDirectory = useCallback(async (path: string | null): Promise<ListLocalDirectoryResult> => {
    if (sessionId === null) return listLocalDirectory(path, showHiddenRef.current);
    return invoke<ListLocalDirectoryResult>("list_remote_directory", {
      request: { session_id: sessionId, path, show_hidden: showHiddenRef.current },
    });
  }, [sessionId]);

  const storeEntries = useCallback((path: string, entries: LocalFsEntry[]) => {
    entriesByPathRef.current = { ...entriesByPathRef.current, [path]: sortTreeEntries(entries) };
    setEntriesByPath(entriesByPathRef.current);
  }, []);

  const clearTree = useCallback(() => {
    rootRef.current = null;
    entriesByPathRef.current = {};
    setRoot(null);
    setRootError(null);
    setEntriesByPath({});
    setErrorsByPath({});
    setExpanded([]);
    setLoading([]);
    setRefreshing(false);
  }, []);

  const loadRoot = useCallback(async (requested: string | null) => {
    const generation = ++generationRef.current;
    clearTree();
    try {
      const result = await listDirectory(requested);
      if (generation !== generationRef.current) return;
      const nextRoot = { requested, path: result.path, parent: result.parent ?? null };
      rootRef.current = nextRoot;
      storeEntries(result.path, result.entries);
      setRoot(nextRoot);
    } catch (reason) {
      if (generation === generationRef.current) setRootError(errorMessage(reason));
    }
  }, [clearTree, listDirectory, storeEntries]);

  useEffect(() => {
    let cancelled = false;
    generationRef.current += 1;
    followedActivePathRef.current = null;
    setRoots(null);
    clearTree();
    const loadRoots = async () => {
      if (sessionId === null) return listLocalRoots();
      const remoteHome = useSessionStore.getState().tabs.find((tab) => tab.id === sessionId)?.remote_home ?? null;
      return [remoteHome ?? "/", "/"];
    };
    void loadRoots().then((result) => {
      if (!cancelled) setRoots(result);
    }).catch((reason) => {
      if (!cancelled) setRootError(errorMessage(reason));
    });
    return () => { cancelled = true; };
  }, [clearTree, sessionId, targetKey]);

  // Follows the active file: the root only moves when a newly active file is outside it.
  useEffect(() => {
    if (!roots) return;
    const current = rootRef.current;
    const activeChanged = followedActivePathRef.current !== activePath;
    followedActivePathRef.current = activePath;
    if (current) {
      if (!activeChanged || !activePath) return;
      if ([current.path, current.requested].some((candidate) => candidate && isSameOrDescendantPath(activePath, candidate))) return;
    }
    void loadRoot(treeRootForActivePath(null, roots, activePath));
  }, [activePath, loadRoot, roots]);

  useEffect(() => {
    if (!requestedRoot || handledRootRequestRef.current === requestedRoot.nonce) return;
    handledRootRequestRef.current = requestedRoot.nonce;
    void loadRoot(requestedRoot.path);
  }, [loadRoot, requestedRoot]);

  const loadChildren = useCallback(async (path: string) => {
    const generation = generationRef.current;
    setLoading((current) => current.includes(path) ? current : [...current, path]);
    setErrorsByPath((current) => {
      if (!(path in current)) return current;
      const rest = { ...current };
      delete rest[path];
      return rest;
    });
    try {
      const result = await listDirectory(path);
      if (generation !== generationRef.current) return null;
      // Keyed by the folder's own path: a symlinked folder resolves elsewhere but is rendered here.
      storeEntries(path, result.entries);
      return entriesByPathRef.current[path];
    } catch (reason) {
      if (generation === generationRef.current) setErrorsByPath((current) => ({ ...current, [path]: errorMessage(reason) }));
      return null;
    } finally {
      if (generation === generationRef.current) setLoading((current) => current.filter((item) => item !== path));
    }
  }, [listDirectory, storeEntries]);

  /** Re-lists the root and every folder the user has opened, keeping what is expanded. */
  const refresh = useCallback(async () => {
    const current = rootRef.current;
    if (!current) {
      if (roots) await loadRoot(treeRootForActivePath(null, roots, activePath));
      return;
    }
    const generation = ++generationRef.current;
    const known = new Set([...Object.keys(entriesByPathRef.current), ...expandedRef.current]);
    const nextEntries: Record<string, LocalFsEntry[]> = {};
    const nextErrors: Record<string, string> = {};
    const visit = async (path: string) => {
      try {
        const entries = sortTreeEntries((await listDirectory(path)).entries);
        nextEntries[path] = entries;
        await Promise.all(entries
          .filter((entry) => entry.kind === "directory" && known.has(entry.path))
          .map((entry) => visit(entry.path)));
      } catch (reason) {
        nextErrors[path] = errorMessage(reason);
      }
    };
    setRefreshing(true);
    setLoading([]);
    await visit(current.path);
    if (generation !== generationRef.current) return;
    setRefreshing(false);
    if (nextErrors[current.path]) {
      // The root could not be re-read: keep what is on screen and say so.
      setErrorsByPath((errors) => ({ ...errors, [current.path]: nextErrors[current.path] }));
      return;
    }
    entriesByPathRef.current = nextEntries;
    setEntriesByPath(nextEntries);
    setErrorsByPath(nextErrors);
    setExpanded((paths) => paths.filter((path) => path in nextEntries || path in nextErrors));
  }, [activePath, listDirectory, loadRoot, roots]);

  const toggleShowHidden = () => {
    const next = !showHiddenRef.current;
    showHiddenRef.current = next;
    setShowHidden(next);
    try {
      globalThis.localStorage?.setItem(SHOW_HIDDEN_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // The choice still applies for this session when storage is unavailable.
    }
    void refresh();
  };

  useEffect(() => {
    if (!root || !activePath) return;
    const base = [root.path, root.requested].find((candidate) => candidate && isSameOrDescendantPath(activePath, candidate));
    const directoryNames = base ? directoryNamesBetween(base, activePath) : null;
    if (!directoryNames) return;
    let cancelled = false;
    const expandActivePath = async () => {
      let currentEntries: LocalFsEntry[] | null = entriesByPathRef.current[root.path] ?? [];
      for (const name of directoryNames) {
        if (cancelled || !currentEntries) return;
        const directory = findDirectory(currentEntries, name);
        if (!directory) return;
        setExpanded((current) => current.includes(directory.path) ? current : [...current, directory.path]);
        currentEntries = entriesByPathRef.current[directory.path] ?? await loadChildren(directory.path);
      }
    };
    void expandActivePath();
    return () => { cancelled = true; };
  }, [activePath, loadChildren, root]);

  useEffect(() => { pendingRevealRef.current = activePath; }, [activePath]);

  // Runs after every render until the active row exists, then scrolls it into view once.
  useEffect(() => {
    const list = listRef.current;
    if (!list || !pendingRevealRef.current) return;
    const row = list.querySelector<HTMLElement>(".editorwisely-tree-row.is-active");
    if (!row) return;
    pendingRevealRef.current = null;
    const listBox = list.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    if (rowBox.top < listBox.top) list.scrollTop -= listBox.top - rowBox.top;
    else if (rowBox.bottom > listBox.top + list.clientHeight) list.scrollTop += rowBox.bottom - (listBox.top + list.clientHeight);
  });

  const revealDirectory = useCallback(async function reveal(path: string, seen?: Set<string>) {
    const visited = seen ?? new Set<string>();
    if (visited.has(path)) return;
    visited.add(path);
    const entries = await loadChildren(path);
    if (!entries) return;
    const open = new Set(expandedRef.current);
    await Promise.all(entries
      .filter((entry) => entry.kind === "directory" && open.has(entry.path))
      .map((entry) => reveal(entry.path, visited)));
  }, [loadChildren]);

  const toggleDirectory = (entry: LocalFsEntry) => {
    if (expanded.includes(entry.path)) {
      setExpanded((current) => current.filter((path) => path !== entry.path));
      return;
    }
    setExpanded((current) => current.includes(entry.path) ? current : [...current, entry.path]);
    void revealDirectory(entry.path);
  };

  const { contextTargetPath, openEntryMenu, openBackgroundMenu, chrome: menuChrome } = useFileWiselyTreeMenu({
    target,
    onOpen,
    onRefresh: () => { void refresh(); },
  });

  const onTreeBackgroundContextMenu = (event: ReactMouseEvent) => {
    if (!root) return;
    openBackgroundMenu(event, root.path);
  };

  const renderDirectoryState = (path: string, depth: number) => {
    const style = { paddingLeft: `${14 + depth * 14}px` };
    if (errorsByPath[path]) return <div className="editorwisely-tree-message" style={style} role="alert">{errorsByPath[path]}</div>;
    if (loading.includes(path)) return <div className="editorwisely-tree-message" style={style} role="status">{t("editor.loading")}</div>;
    // Match Files tree: expanded empty folders stay quiet (no "Empty folder" placeholder).
    return null;
  };

  const renderEntries = (path: string, depth: number) => (entriesByPath[path] ?? []).map((entry) => {
    const isDirectory = entry.kind === "directory";
    const isExpanded = expanded.includes(entry.path);
    return <div className="editorwisely-tree-item" key={entry.path}>
      <button
        type="button"
        className={`editorwisely-tree-row${entry.path === activePath ? " is-active" : ""}${entry.path === contextTargetPath ? " is-context-target" : ""}`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        title={entry.path}
        aria-expanded={isDirectory ? isExpanded : undefined}
        data-testid={isDirectory ? "editorwisely-tree-directory" : "editorwisely-tree-file"}
        onClick={() => {
          if (isDirectory) {
            toggleDirectory(entry);
            return;
          }
          onOpenIntent?.(entry.path);
          onOpen(entry.path);
        }}
        onContextMenu={(event) => { void openEntryMenu(event, entry); }}
      >
        {isDirectory ? isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} /> : <LocalFsEntryIcon kind="file" name={entry.name} />}
        {isDirectory ? <Folder size={14} /> : null}
        <span className="editorwisely-tree-name">{entry.name}</span>
      </button>
      {isDirectory && isExpanded ? <>{renderDirectoryState(entry.path, depth + 1)}{renderEntries(entry.path, depth + 1)}</> : null}
    </div>;
  });

  const hiddenLabel = t(showHidden ? "localFs.hideHidden" : "localFs.showHidden");
  const collapseLabel = t("localFs.collapseAll");
  return <aside className="editorwisely-tree" data-testid="editorwisely-tree" aria-label={t("editor.treeTitle")} style={width ? { width } : undefined}>
    <header className="editorwisely-tree-head">
      {headerLeading}
      {root ? (
        <div className="editorwisely-tree-breadcrumb" data-testid="editorwisely-tree-root">
          <LocalFsPathBreadcrumb
            path={root.path}
            onNavigate={(next) => { void loadRoot(next); }}
            onEdit={() => onChooseFolder?.(root.path)}
          />
        </div>
      ) : (
        <strong className="editorwisely-tree-root" data-testid="editorwisely-tree-root">{t("editor.treeTitle")}</strong>
      )}
      <div className="editorwisely-tree-actions">
        <button
          type="button"
          className="editorwisely-tree-action"
          title={t("localFs.goUp")}
          aria-label={t("localFs.goUp")}
          data-testid="editorwisely-tree-parent"
          disabled={!root?.parent}
          onClick={() => root?.parent && void loadRoot(root.parent)}
        ><ArrowUp size={14} aria-hidden="true" /></button>
        {onChooseFolder ? <button
          type="button"
          className="editorwisely-tree-action"
          title={t("markwisely.chooseFolder")}
          aria-label={t("markwisely.chooseFolder")}
          data-testid="editorwisely-tree-choose-folder"
          onClick={() => onChooseFolder(root?.path ?? null)}
        ><FolderOpen size={14} aria-hidden="true" /></button> : null}
        <button
          type="button"
          className="editorwisely-tree-action"
          title={collapseLabel}
          aria-label={collapseLabel}
          data-testid="editorwisely-tree-collapse-all"
          disabled={expanded.length === 0}
          onClick={collapseAll}
        ><FoldVertical size={14} aria-hidden="true" /></button>
        <button
          type="button"
          className="editorwisely-tree-action"
          title={hiddenLabel}
          aria-label={hiddenLabel}
          aria-pressed={showHidden}
          data-testid="editorwisely-tree-hidden-toggle"
          onClick={toggleShowHidden}
        >{showHidden ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}</button>
        <button
          type="button"
          className="editorwisely-tree-action"
          title={t("localFs.refresh")}
          aria-label={t("localFs.refresh")}
          data-testid="editorwisely-tree-refresh"
          disabled={refreshing || (!root && !rootError)}
          onClick={() => void refresh()}
        ><RefreshCw size={14} aria-hidden="true" /></button>
      </div>
    </header>
    {menuChrome}
    {rootError ? <div className="editorwisely-tree-message" role="alert">{rootError}</div> : null}
    {!root && !rootError ? <div className="editorwisely-tree-message" role="status">{t("editor.loading")}</div> : null}
    {root ? (
      <div
        className="editorwisely-tree-list"
        ref={listRef}
        aria-busy={refreshing}
        onContextMenu={onTreeBackgroundContextMenu}
      >
        <div className="editorwisely-tree-rows">{renderDirectoryState(root.path, 0)}{renderEntries(root.path, 0)}</div>
      </div>
    ) : null}
  </aside>;
}
