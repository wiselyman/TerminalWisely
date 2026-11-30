import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight, FileText, Folder } from "lucide-react";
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

type Props = { target: DesktopTarget; activePath: string | null; onOpen: (path: string) => void; width?: number };

/** The folder the tree asked for and the path the listing resolved it to. */
type TreeRoot = { requested: string | null; path: string };

function errorMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : String(reason);
}

function findDirectory(entries: LocalFsEntry[], name: string) {
  const directories = entries.filter((entry) => entry.kind === "directory");
  return directories.find((entry) => entry.name === name)
    ?? directories.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
}

export function EditorWiselyTree({ target, activePath, onOpen, width }: Props) {
  const { t } = useTranslation("tools");
  const targetKey = desktopTargetKey(target);
  const sessionId = target.kind === "ssh" ? target.sessionId : null;
  const [roots, setRoots] = useState<string[] | null>(null);
  const [root, setRoot] = useState<TreeRoot | null>(null);
  const [entriesByPath, setEntriesByPath] = useState<Record<string, LocalFsEntry[]>>({});
  const [expanded, setExpanded] = useState<string[]>([]);
  const [loading, setLoading] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const entriesByPathRef = useRef<Record<string, LocalFsEntry[]>>({});
  const rootRef = useRef<TreeRoot | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const pendingRevealRef = useRef<string | null>(activePath);

  const listDirectory = useCallback(async (path: string | null): Promise<ListLocalDirectoryResult> => {
    if (sessionId === null) return listLocalDirectory(path, false);
    return invoke<ListLocalDirectoryResult>("list_remote_directory", {
      request: { session_id: sessionId, path, show_hidden: false },
    });
  }, [sessionId]);

  const storeEntries = useCallback((path: string, entries: LocalFsEntry[]) => {
    entriesByPathRef.current = { ...entriesByPathRef.current, [path]: sortTreeEntries(entries) };
    setEntriesByPath(entriesByPathRef.current);
  }, []);

  useEffect(() => {
    let cancelled = false;
    rootRef.current = null;
    entriesByPathRef.current = {};
    setRoots(null);
    setRoot(null);
    setEntriesByPath({});
    setExpanded([]);
    setError(null);
    const loadRoots = async () => {
      if (sessionId === null) return listLocalRoots();
      const remoteHome = useSessionStore.getState().tabs.find((tab) => tab.id === sessionId)?.remote_home ?? null;
      return [remoteHome ?? "/", "/"];
    };
    void loadRoots().then((result) => {
      if (!cancelled) setRoots(result);
    }).catch((reason) => {
      if (!cancelled) setError(errorMessage(reason));
    });
    return () => { cancelled = true; };
  }, [sessionId, targetKey]);

  useEffect(() => {
    if (!roots) return;
    const current = rootRef.current;
    const currentRoot = current
      ? [current.path, current.requested].find((candidate) => candidate && (!activePath || isSameOrDescendantPath(activePath, candidate))) ?? null
      : null;
    if (currentRoot) return;
    const requested = treeRootForActivePath(null, roots, activePath);
    let cancelled = false;
    rootRef.current = null;
    entriesByPathRef.current = {};
    setRoot(null);
    setEntriesByPath({});
    setExpanded([]);
    void listDirectory(requested).then((result) => {
      if (cancelled) return;
      const nextRoot = { requested, path: result.path };
      rootRef.current = nextRoot;
      storeEntries(result.path, result.entries);
      setRoot(nextRoot);
      setError(null);
    }).catch((reason) => {
      if (!cancelled) setError(errorMessage(reason));
    });
    return () => { cancelled = true; };
  }, [activePath, listDirectory, roots, storeEntries]);

  const loadChildren = useCallback(async (path: string) => {
    setLoading((current) => current.includes(path) ? current : [...current, path]);
    try {
      const result = await listDirectory(path);
      // Keyed by the folder's own path: a symlinked folder resolves elsewhere but is rendered here.
      storeEntries(path, result.entries);
      setError(null);
      return entriesByPathRef.current[path];
    } catch (reason) {
      setError(errorMessage(reason));
      return null;
    } finally {
      setLoading((current) => current.filter((item) => item !== path));
    }
  }, [listDirectory, storeEntries]);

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

  const toggleDirectory = (entry: LocalFsEntry) => {
    if (expanded.includes(entry.path)) {
      setExpanded((current) => current.filter((path) => path !== entry.path));
      return;
    }
    setExpanded((current) => [...current, entry.path]);
    if (!entriesByPathRef.current[entry.path]) void loadChildren(entry.path);
  };

  const renderEntries = (path: string, depth: number) => (entriesByPath[path] ?? []).map((entry) => {
    const isDirectory = entry.kind === "directory";
    const isExpanded = expanded.includes(entry.path);
    return <div className="editorwisely-tree-item" key={entry.path}>
      <button
        type="button"
        className={`editorwisely-tree-row${entry.path === activePath ? " is-active" : ""}`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        title={entry.path}
        aria-expanded={isDirectory ? isExpanded : undefined}
        data-testid={isDirectory ? "editorwisely-tree-directory" : "editorwisely-tree-file"}
        onClick={() => isDirectory ? toggleDirectory(entry) : onOpen(entry.path)}
      >
        {isDirectory ? isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} /> : <FileText size={14} />}
        {isDirectory ? <Folder size={14} /> : null}
        <span className="editorwisely-tree-name">{entry.name}</span>
      </button>
      {isDirectory && isExpanded ? loading.includes(entry.path)
        ? <div className="editorwisely-tree-message" style={{ paddingLeft: `${28 + depth * 14}px` }} role="status">{t("editor.loading")}</div>
        : renderEntries(entry.path, depth + 1)
        : null}
    </div>;
  });

  return <aside className="editorwisely-tree" data-testid="editorwisely-tree" aria-label={t("editor.treeTitle")} style={width ? { width } : undefined}>
    <header className="editorwisely-tree-head"><span>{t("editor.treeTitle")}</span>{root ? <small title={root.path}>{root.path}</small> : null}</header>
    {error ? <div className="editorwisely-tree-message" role="alert">{error}</div> : null}
    {!root && !error ? <div className="editorwisely-tree-message" role="status">{t("editor.loading")}</div> : null}
    {root ? <div className="editorwisely-tree-list" ref={listRef}><div className="editorwisely-tree-rows">{renderEntries(root.path, 0)}</div></div> : null}
  </aside>;
}
