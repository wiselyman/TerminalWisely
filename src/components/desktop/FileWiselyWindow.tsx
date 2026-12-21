import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";
import { PanelLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DesktopTarget } from "../../lib/desktopTarget";
import { desktopTargetKey } from "../../lib/desktopTarget";
import {
  consumeFileWiselyPreferCollapsedTree,
  drainFileWiselyOpen,
  peekFileWiselyOpenRevision,
  subscribeFileWiselyOpen,
} from "../../lib/fileWiselyOpen";
import { extensionOfPath, previewKindFromExtension } from "../../lib/fileType";
import { fileWiselyViewForPath } from "../../lib/fileWiselyRouting";
import { fileWiselyPreviewBase, fileWiselyRemoteTab, withFileWiselyPreviewMemory, type FileWiselyPreviewMemories } from "../../lib/fileWiselyPreviewSlot";
import { needsFileWiselyRemotePreview } from "../../lib/fileWiselyRemotePreview";
import { isBinaryPreviewTooLarge } from "../../lib/fileWiselyPreviewLimit";
import { probeFileWiselyBytes } from "../../lib/fileWiselySize";
import { fileTabsChosenByMenu, mergeFileWiselyTabs, nextActivePathAfterClose, storePathToFollow, type FileTabMenuAction, type FileWiselyTab } from "../../lib/fileWiselyTabs";
import { TREE_DEFAULT_WIDTH, clampTreeWidth } from "../../lib/fileWiselyTree";
import { useEditorWiselyStore, type EditorDocument } from "../../stores/editorWiselyStore";
import { useMarkWiselyStore, type MarkWiselyDocument } from "../../stores/markWiselyStore";
import { previewTabId } from "../../stores/previewTypes";
import { usePreviewStore } from "../../stores/previewStore";
import { TabContextMenu } from "../TabContextMenu";
import { LocalFsEntryIcon } from "../LocalFsIcons";
import { PdfOpeningStatus } from "../preview/PdfOpeningStatus";
import { DesktopAppWindow } from "./DesktopAppWindow";
import { EditorWiselyTree, type TreeRootRequest } from "./EditorWiselyTree";
import { EditorWiselyWindow } from "./EditorWiselyWindow";
import { MarkWiselyFilePicker } from "./MarkWiselyFilePicker";
import { MarkWiselyWindow } from "./MarkWiselyWindow";
import { FileWiselyDocumentPreview } from "./FileWiselyDocumentPreview";
import { FileWiselyImageNav } from "./FileWiselyImageNav";
import { FileWiselyKeptPreviews } from "./FileWiselyKeptPreviews";
import { nextWarmPdfPaths } from "../../lib/fileWiselyOfficeKeep";
import { closePreviewSession, previewByteCacheKey } from "../../lib/previewByteCache";
import { flushPreviewEditor } from "../../lib/previewEditorFlush";
import { useToastStore } from "../../stores/toastStore";
import "./FileWiselyWindow.css";

const EMPTY_EDITOR_DOCUMENTS: EditorDocument[] = [];
const EMPTY_MARKDOWN_DOCUMENTS: MarkWiselyDocument[] = [];
const TREE_WIDTH_STORAGE_KEY = "filewisely.treeWidth.v1";
const TREE_KEYBOARD_STEP = 16;

type PreviewTab = { id: string; path: string };

function closeTabLabel(tab: FileWiselyTab, name: string, translate: (key: string, values?: { name: string }) => string) {
  if (tab.kind === "editor") return translate("editor.closeDocument", { name });
  if (tab.kind === "markdown") return translate("markwisely.closeDocument", { name });
  return translate("fileWisely.closePreview", { name });
}

function FileWiselyKeptRemote({
  target,
  path,
  sizeBytes = null,
  shown,
  onPdfEngineReady,
}: {
  target: DesktopTarget;
  path: string;
  sizeBytes?: number | null;
  shown: boolean;
  onPdfEngineReady?: (path: string) => void;
}) {
  const remote = usePreviewStore((state) => (
    target.kind === "ssh" ? fileWiselyRemoteTab(state.tabs, target.sessionId, path) : null
  ));
  return (
    <FileWiselyDocumentPreview
      target={target}
      path={path}
      sizeBytes={sizeBytes}
      shown={shown}
      onPdfEngineReady={onPdfEngineReady ? () => onPdfEngineReady(path) : undefined}
      remote={target.kind === "ssh" ? { loading: Boolean(remote?.loading), error: remote?.error ?? null, cachePath: remote?.data?.local_cache_path ?? null } : null}
    />
  );
}

function readStoredTreeWidth(): number {
  try {
    const stored = Number(globalThis.localStorage?.getItem(TREE_WIDTH_STORAGE_KEY));
    return Number.isFinite(stored) && stored > 0 ? stored : TREE_DEFAULT_WIDTH;
  } catch {
    return TREE_DEFAULT_WIDTH;
  }
}

/** Unified file workspace that routes into the existing editor document stores. */
export function FileWiselyWindow({ target }: { target: DesktopTarget }) {
  const { t } = useTranslation("tools");
  const { t: tp } = useTranslation("preview");
  const key = desktopTargetKey(target);
  const editorDocs = useEditorWiselyStore((state) => state.docs[key] ?? EMPTY_EDITOR_DOCUMENTS);
  const editorActiveId = useEditorWiselyStore((state) => state.active[key] ?? null);
  const markdownDocuments = useMarkWiselyStore((state) => state.openDocuments[key] ?? EMPTY_MARKDOWN_DOCUMENTS);
  const markdownDocument = useMarkWiselyStore((state) => {
    const activeId = state.activeDocumentIds[key];
    return state.openDocuments[key]?.find((document) => document.documentId === activeId) ?? null;
  });
  const activeEditorPath = editorDocs.find((document) => document.id === editorActiveId)?.path ?? null;
  const initialPreviewPath = activeEditorPath ?? markdownDocument?.path ?? null;
  const [previewMemories, setPreviewMemories] = useState<FileWiselyPreviewMemories>({});
  const previewMemory = fileWiselyPreviewBase(previewMemories, key, initialPreviewPath);
  const activePath = previewMemory.activePath;
  const textBytesByPath = previewMemory.textBytesByPath;
  const welcomeTool = previewMemory.welcomeTool;
  const patchPreview = (update: (current: typeof previewMemory) => typeof previewMemory) => {
    const targetKey = key;
    const seedPath = initialPreviewPath;
    setPreviewMemories((current) => withFileWiselyPreviewMemory(current, targetKey, seedPath, update));
  };
  const [pendingEditorCloseId, setPendingEditorCloseId] = useState<string | null>(null);
  const [treeOpen, setTreeOpen] = useState(true);
  const [treeWidth, setTreeWidth] = useState(readStoredTreeWidth);
  const [treeFolderPicker, setTreeFolderPicker] = useState<{ initialPath: string | null } | null>(null);
  const [treeRootRequest, setTreeRootRequest] = useState<TreeRootRequest | null>(null);
  const [previewTabsByTarget, setPreviewTabsByTarget] = useState<Record<string, PreviewTab[]>>({});
  const [tabMenu, setTabMenu] = useState<{ index: number; x: number; y: number } | null>(null);
  const [warmPdfPaths, setWarmPdfPaths] = useState<string[]>([]);
  const [openingPdfPath, setOpeningPdfPath] = useState<string | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const previewTabs = previewTabsByTarget[key] ?? [];
  const pendingOpenRevision = useSyncExternalStore(subscribeFileWiselyOpen, peekFileWiselyOpenRevision, () => 0);
  const openQueue = useRef(Promise.resolve());

  useEffect(() => {
    setWarmPdfPaths((current) => nextWarmPdfPaths(current, activePath));
  }, [activePath]);

  const applyTreeWidth = (width: number) => {
    const next = clampTreeWidth(width, workspaceRef.current?.clientWidth ?? Number.POSITIVE_INFINITY);
    setTreeWidth(next);
    try {
      globalThis.localStorage?.setItem(TREE_WIDTH_STORAGE_KEY, String(next));
    } catch {
      // The width still applies for this session when storage is unavailable.
    }
  };

  const startTreeResize = (event: ReactPointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const originX = event.clientX;
    const originWidth = workspaceRef.current?.querySelector<HTMLElement>(".editorwisely-tree")?.getBoundingClientRect().width ?? treeWidth;
    const move = (moveEvent: PointerEvent) => applyTreeWidth(originWidth + moveEvent.clientX - originX);
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const resizeTreeWithKeyboard = (event: ReactKeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    applyTreeWidth(treeWidth + (event.key === "ArrowRight" ? TREE_KEYBOARD_STEP : -TREE_KEYBOARD_STEP));
  };
  const view = useMemo(() => activePath ? fileWiselyViewForPath(activePath, textBytesByPath[activePath]) : welcomeTool ?? "welcome", [activePath, textBytesByPath, welcomeTool]);
  const fileTabs = mergeFileWiselyTabs(
    editorDocs.map((document) => ({ id: document.id, path: document.path, dirty: document.text !== document.savedText })),
    markdownDocuments.map((document) => ({ id: document.documentId, path: document.path, dirty: document.text !== document.savedText })),
    previewTabs.map((tab) => ({ id: tab.id, path: tab.path, dirty: false })),
  );

  const ensureRemotePreview = async (path: string) => {
    if (target.kind !== "ssh") return;
    const store = usePreviewStore.getState();
    if (store.sudoPrompt?.sessionId === target.sessionId && store.sudoPrompt?.path === path) return;
    const remote = fileWiselyRemoteTab(store.tabs, target.sessionId, path);
    const remoteState = remote
      ? {
          loading: Boolean(remote.loading),
          error: remote.error ?? null,
          cachePath: remote.data?.local_cache_path ?? null,
        }
      : null;
    if (!needsFileWiselyRemotePreview(remoteState)) return;
    store.hostPreviewInFileWisely(target.sessionId);
    await store.openPreview(target.sessionId, path, undefined, textBytesByPath[path]);
    const afterState = usePreviewStore.getState();
    const after = fileWiselyRemoteTab(afterState.tabs, target.sessionId, path);
    const sudoPending = afterState.sudoPrompt?.sessionId === target.sessionId && afterState.sudoPrompt?.path === path;
    // Rejected opens remove the store tab; keep Workbench tabs that still carry an error/sudo state.
    if (!after && !sudoPending) {
      setPreviewTabsByTarget((current) => ({
        ...current,
        [key]: (current[key] ?? []).filter((tab) => tab.path !== path),
      }));
      patchPreview((memory) => ({
        ...memory,
        activePath: memory.activePath === path ? null : memory.activePath,
      }));
    }
  };

  const activateFileTab = (tab: FileWiselyTab) => {
    patchPreview((current) => ({ ...current, welcomeTool: null, activePath: tab.path }));
    if (tab.kind === "editor") useEditorWiselyStore.getState().activate(target, tab.id);
    else if (tab.kind === "markdown") useMarkWiselyStore.getState().activateDocument(key, tab.id);
    else if (tab.kind === "preview" && target.kind === "ssh") void ensureRemotePreview(tab.path);
  };

  const showPathAfterClose = (tab: FileWiselyTab) => {
    const next = nextActivePathAfterClose(fileTabs, tab, {
      editor: editorActiveId,
      markdown: markdownDocument?.documentId ?? null,
      preview: previewTabs.find((item) => item.path === activePath)?.id ?? null,
    });
    patchPreview((current) => ({ ...current, activePath: next, welcomeTool: next ? current.welcomeTool : null }));
    if (!next) {
      return;
    }
    const nextTab = fileTabs.find((item) => item.path === next && !(item.kind === tab.kind && item.id === tab.id));
    if (nextTab?.kind === "editor") useEditorWiselyStore.getState().activate(target, nextTab.id);
    else if (nextTab?.kind === "markdown") useMarkWiselyStore.getState().activateDocument(key, nextTab.id);
  };

  const releaseRemotePreview = async (path: string) => {
    closePreviewSession(previewByteCacheKey(key, path));
    if (target.kind !== "ssh") return;
    const store = usePreviewStore.getState();
    await store.closeTab(previewTabId(target.sessionId, path));
    store.releasePreviewHost(target.sessionId);
  };

  const readMarkdownDraft = () => {
    try {
      return flushPreviewEditor(`markwisely-${key}`);
    } catch {
      // The editor can still be loading its converter. Closing must use the stored text.
      return null;
    }
  };

  const closeFileTab = async (tab: FileWiselyTab) => {
    const wasActive = activePath === tab.path;
    if (tab.kind === "preview") {
      setPreviewTabsByTarget((current) => ({ ...current, [key]: (current[key] ?? []).filter((item) => item.id !== tab.id) }));
      await releaseRemotePreview(tab.path);
      if (wasActive) showPathAfterClose(tab);
      return;
    }
    if (tab.kind === "editor") {
      if (tab.dirty) {
        setPendingEditorCloseId(tab.id);
        return;
      }
      useEditorWiselyStore.getState().close(target, tab.id);
      if (wasActive) showPathAfterClose(tab);
      return;
    }
    const latest = readMarkdownDraft();
    if (latest !== null) useMarkWiselyStore.getState().setEditorValue(key, latest, tab.id);
    try {
      const current = useMarkWiselyStore.getState().getDocuments(key).find((document) => document.documentId === tab.id);
      if (current && current.text !== current.savedText) await useMarkWiselyStore.getState().saveDocument(key, tab.id);
      await useMarkWiselyStore.getState().closeDocument(key, tab.id);
      if (wasActive) showPathAfterClose(tab);
    } catch (error) {
      useToastStore.getState().pushToast(error instanceof Error ? error.message : String(error), false);
    }
  };

  const closeTabsWithoutFocus = async (tabs: FileWiselyTab[]) => {
    const dirty = tabs.filter((tab) => tab.kind === "editor" && tab.dirty);
    const rest = tabs.filter((tab) => !(tab.kind === "editor" && tab.dirty));
    const previewIds = new Set(rest.filter((tab) => tab.kind === "preview").map((tab) => tab.id));
    if (previewIds.size > 0) {
      setPreviewTabsByTarget((current) => ({ ...current, [key]: (current[key] ?? []).filter((item) => !previewIds.has(item.id)) }));
      for (const tab of rest) {
        if (tab.kind === "preview") await releaseRemotePreview(tab.path);
      }
    }
    let flushedMarkdown = false;
    for (const tab of rest) {
      if (tab.kind === "editor") {
        useEditorWiselyStore.getState().close(target, tab.id);
        continue;
      }
      if (tab.kind !== "markdown") continue;
      if (!flushedMarkdown) {
        flushedMarkdown = true;
        const latest = readMarkdownDraft();
        const activeId = useMarkWiselyStore.getState().activeDocumentIds[key];
        if (latest !== null && activeId) useMarkWiselyStore.getState().setEditorValue(key, latest, activeId);
      }
      const current = useMarkWiselyStore.getState().getDocuments(key).find((document) => document.documentId === tab.id);
      if (current && current.text !== current.savedText) await useMarkWiselyStore.getState().saveDocument(key, tab.id);
      await useMarkWiselyStore.getState().closeDocument(key, tab.id);
    }
    return dirty;
  };

  const applyTabMenu = async (action: FileTabMenuAction) => {
    if (!tabMenu) return;
    const choice = fileTabsChosenByMenu(fileTabs, tabMenu.index, action);
    setTabMenu(null);
    if (action === "close" && choice.closing[0]) {
      await closeFileTab(choice.closing[0]);
      return;
    }
    if (choice.closing.length === 0) return;
    try {
      const dirty = await closeTabsWithoutFocus(choice.closing);
      const active = dirty[0] ?? choice.active;
      if (active) {
        patchPreview((current) => ({ ...current, welcomeTool: null, activePath: active.path }));
        if (active.kind === "editor") useEditorWiselyStore.getState().activate(target, active.id);
        else if (active.kind === "markdown") useMarkWiselyStore.getState().activateDocument(key, active.id);
      } else {
        patchPreview((current) => ({ ...current, activePath: null, welcomeTool: null }));
      }
      if (dirty[0]) setPendingEditorCloseId(dirty[0].id);
    } catch (error) {
      useToastStore.getState().pushToast(error instanceof Error ? error.message : String(error), false);
    }
  };

  const resolveEditorClose = async (saveChanges: boolean) => {
    if (!pendingEditorCloseId) return;
    const id = pendingEditorCloseId;
    const path = useEditorWiselyStore.getState().docs[key]?.find((item) => item.id === id)?.path;
    const wasActive = path !== undefined && path === activePath;
    if (saveChanges) {
      await useEditorWiselyStore.getState().save(target, id);
      const document = useEditorWiselyStore.getState().docs[key]?.find((item) => item.id === id);
      if (document && document.text !== document.savedText) return;
    }
    useEditorWiselyStore.getState().close(target, id);
    setPendingEditorCloseId(null);
    if (wasActive) showPathAfterClose({ kind: "editor", id, path: path ?? "", dirty: false });
  };

  const followRef = useRef<Record<string, {
    editor: string | null;
    markdown: string | null;
    editorPaths: string[];
    markdownPaths: string[];
  }>>({});
  useEffect(() => {
    const markdownPath = markdownDocument?.path ?? null;
    const editorPaths = editorDocs.map((document) => document.path);
    const markdownPaths = markdownDocuments.map((document) => document.path);
    const snapshot = {
      editor: activeEditorPath,
      markdown: markdownPath,
      editorPaths,
      markdownPaths,
    };
    const prev = followRef.current[key];
    if (!prev) {
      followRef.current[key] = snapshot;
      return;
    }
    const next = storePathToFollow({
      view: activePath ? view : "welcome",
      activeEditorPath,
      activeMarkdownPath: markdownPath,
      previousEditorPath: prev.editor,
      previousMarkdownPath: prev.markdown,
      previousEditorPaths: prev.editorPaths,
      previousMarkdownPaths: prev.markdownPaths,
    });
    followRef.current[key] = snapshot;
    if (next && next !== activePath) {
      const targetKey = key;
      const seedPath = initialPreviewPath;
      setPreviewMemories((current) => withFileWiselyPreviewMemory(current, targetKey, seedPath, (memory) => ({
        ...memory,
        activePath: next,
      })));
    }
  }, [activeEditorPath, activePath, editorDocs, initialPreviewPath, key, markdownDocument?.path, markdownDocuments, view]);

  const stepImage = async (path: string) => {
    const targetKey = key;
    const current = activePath;
    const alreadyOpen = (previewTabsByTarget[targetKey] ?? []).some((tab) => tab.path === path);
    if (!alreadyOpen && current) {
      setPreviewTabsByTarget((tabs) => ({
        ...tabs,
        [targetKey]: (tabs[targetKey] ?? []).map((tab) => (
          tab.path === current ? { ...tab, id: path, path } : tab
        )),
      }));
    }
    await openPath(path);
  };

  const openPath = async (path: string) => {
    const targetKey = key;
    const openTarget = target;
    const knownBytes = textBytesByPath[path];
    let nextView = fileWiselyViewForPath(path, knownBytes);
    const isPdf = extensionOfPath(path) === "pdf";

    const activate = (view: typeof nextView, sizeBytes?: number | null) => {
      setPreviewMemories((current) => withFileWiselyPreviewMemory(current, targetKey, null, (memory) => ({
        ...memory,
        welcomeTool: null,
        activePath: path,
        textBytesByPath: sizeBytes == null
          ? memory.textBytesByPath
          : { ...memory.textBytesByPath, [path]: sizeBytes },
      })));
      if (view === "preview") {
        setPreviewTabsByTarget((current) => {
          const existing = current[targetKey] ?? [];
          return existing.some((tab) => tab.path === path)
            ? current
            : { ...current, [targetKey]: [...existing, { id: path, path }] };
        });
      }
    };

    // Force the click frame to paint tab + opening status before any await / heavy work.
    if (nextView !== "unsupported") {
      flushSync(() => {
        if (isPdf) {
          const tabExists = (previewTabsByTarget[targetKey] ?? []).some((tab) => tab.path === path);
          setOpeningPdfPath(tabExists ? null : path);
        }
        activate(nextView);
      });
    }

    if (nextView === "unsupported") {
      const size = await probeFileWiselyBytes(openTarget, path);
      if (size != null) {
        nextView = fileWiselyViewForPath(path, size);
        flushSync(() => {
          if (extensionOfPath(path) === "pdf") {
            const tabExists = (previewTabsByTarget[targetKey] ?? []).some((tab) => tab.path === path);
            setOpeningPdfPath(tabExists ? null : path);
          }
          activate(nextView, size);
        });
      } else {
        activate("unsupported");
      }
    }

    if (nextView === "preview") {
      let size: number | null = textBytesByPath[path] ?? knownBytes ?? null;
      if (size == null) {
        size = await probeFileWiselyBytes(openTarget, path);
        if (size != null) {
          flushSync(() => activate(nextView, size));
        }
      }
      if (isBinaryPreviewTooLarge(path, size)) {
        setOpeningPdfPath((current) => (current === path ? null : current));
        if (openTarget.kind === "ssh") {
          const store = usePreviewStore.getState();
          store.hostPreviewInFileWisely(openTarget.sessionId);
          await store.openPreview(openTarget.sessionId, path, undefined, size ?? undefined);
        }
        return;
      }
      if (openTarget.kind === "ssh") {
        const store = usePreviewStore.getState();
        store.hostPreviewInFileWisely(openTarget.sessionId);
        await store.openPreview(openTarget.sessionId, path, undefined, size ?? undefined);
        const afterState = usePreviewStore.getState();
        const after = fileWiselyRemoteTab(afterState.tabs, openTarget.sessionId, path);
        const sudoPending = afterState.sudoPrompt?.sessionId === openTarget.sessionId && afterState.sudoPrompt?.path === path;
        // Unsupported rejects remove the store tab; keep Workbench tabs that still carry an error/sudo state.
        if (!after && !sudoPending) {
          setPreviewTabsByTarget((current) => ({
            ...current,
            [targetKey]: (current[targetKey] ?? []).filter((tab) => tab.path !== path),
          }));
          patchPreview((memory) => ({
            ...memory,
            activePath: memory.activePath === path ? null : memory.activePath,
          }));
        }
        if (extensionOfPath(path) !== "pdf") {
          setOpeningPdfPath((current) => (current === path ? null : current));
        }
        return;
      }
      if (extensionOfPath(path) !== "pdf") {
        setOpeningPdfPath((current) => (current === path ? null : current));
      }
      return;
    }

    if (nextView === "markdown") {
      await useMarkWiselyStore.getState().openDocument({
        target: openTarget,
        sessionId: openTarget.kind === "ssh" ? openTarget.sessionId : undefined,
        hostKey: openTarget.kind === "local" ? "local" : openTarget.sessionId,
        path,
      });
      setOpeningPdfPath((current) => (current === path ? null : current));
    } else if (nextView === "editor") {
      await useEditorWiselyStore.getState().open(openTarget, path);
      setOpeningPdfPath((current) => (current === path ? null : current));
    }
  };

  useLayoutEffect(() => {
    if (pendingOpenRevision === 0) return;
    if (consumeFileWiselyPreferCollapsedTree()) setTreeOpen(false);
  }, [pendingOpenRevision]);

  useEffect(() => {
    if (pendingOpenRevision === 0) return;
    openQueue.current = openQueue.current.then(async () => {
      let path = drainFileWiselyOpen();
      while (path) {
        try {
          await openPath(path);
        } catch {
          /* The document stores report their own open errors. */
        }
        path = drainFileWiselyOpen();
      }
    }).catch(() => undefined);
  }, [pendingOpenRevision]);

  const treeToggle = (
    <button
      type="button"
      className="editorwisely-tree-action filewisely-tree-toggle"
      title={t(treeOpen ? "editor.hideTree" : "editor.showTree")}
      aria-label={t(treeOpen ? "editor.hideTree" : "editor.showTree")}
      aria-pressed={treeOpen}
      data-testid="editorwisely-tree-toggle"
      onClick={() => setTreeOpen((open) => !open)}
    ><PanelLeft size={14} aria-hidden="true" /></button>
  );

  return (
    <DesktopAppWindow
      appId="filewisely"
      title={t("desktop.appFileWisely")}
      leading={null}
      panelTestId="editorwisely-window"
      floatTestId="editorwisely-window-float"
      minimizeTestId="editorwisely-minimize"
      maximizeTestId="editorwisely-maximize"
      closeTestId="editorwisely-close"
      bodyClassName="filewisely-window"
      headerStart={treeToggle}
      headerLeadingActions={fileTabs.length ? <div className="editorwisely-tabs filewisely-document-tabs" role="tablist" data-testid="filewisely-document-tabs">{fileTabs.map((tab, index) => { const name = tab.path.split(/[\\/]/).pop() ?? tab.path; return <span className={`editorwisely-tab${activePath === tab.path ? " active" : ""}`} key={`${tab.kind}:${tab.id}`} onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); activateFileTab(tab); setTabMenu({ index, x: event.clientX, y: event.clientY }); }}><button type="button" role="tab" aria-selected={activePath === tab.path} title={name} onClick={() => activateFileTab(tab)}><LocalFsEntryIcon kind="file" name={name} /><span>{name}{tab.dirty ? " ●" : ""}</span></button><button type="button" aria-label={closeTabLabel(tab, name, t)} onClick={() => void closeFileTab(tab)}>×</button></span>; })}</div> : undefined}
      onCloseRequest={async () => {
        const latestMarkdown = readMarkdownDraft();
        if (latestMarkdown !== null) {
          const activeId = useMarkWiselyStore.getState().activeDocumentIds[key];
          if (activeId) useMarkWiselyStore.getState().setEditorValue(key, latestMarkdown, activeId);
        }
        try {
          for (const document of useMarkWiselyStore.getState().getDocuments(key)) {
            const current = useMarkWiselyStore.getState().getDocuments(key).find((item) => item.documentId === document.documentId);
            if (current && current.text !== current.savedText) await useMarkWiselyStore.getState().saveDocument(key, current.documentId);
          }
        } catch (error) {
          useToastStore.getState().pushToast(error instanceof Error ? error.message : String(error), false);
          return false;
        }
        for (const document of useEditorWiselyStore.getState().docs[key] ?? []) {
          if (document.text === document.savedText) continue;
          await useEditorWiselyStore.getState().save(target, document.id);
          const saved = useEditorWiselyStore.getState().docs[key]?.find((item) => item.id === document.id);
          if (saved && saved.text !== saved.savedText) return false;
        }
        if (target.kind === "ssh") {
          const store = usePreviewStore.getState();
          for (const tab of previewTabs) await store.closeTab(previewTabId(target.sessionId, tab.path));
          store.releasePreviewHost(target.sessionId);
        }
        return true;
      }}
    >
      <div className="filewisely-workspace" data-testid="filewisely-workspace" ref={workspaceRef}>
        {treeOpen ? <EditorWiselyTree
          target={target}
          activePath={activePath}
          onOpenIntent={(path) => {
            const kind = previewKindFromExtension(extensionOfPath(path));
            if (kind === "pdf" || kind === "archive" || kind === "image" || kind === "office" || kind === "book") {
              flushSync(() => setOpeningPdfPath(path));
            }
          }}
          onOpen={(path) => void openPath(path)}
          width={treeWidth}
          requestedRoot={treeRootRequest}
          onChooseFolder={(currentRoot) => setTreeFolderPicker({ initialPath: currentRoot })}
        /> : null}
        {treeOpen ? <div
          className="filewisely-tree-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label={t("editor.treeResize")}
          aria-valuenow={treeWidth}
          tabIndex={0}
          data-testid="filewisely-tree-resizer"
          onPointerDown={startTreeResize}
          onKeyDown={resizeTreeWithKeyboard}
        /> : null}
        <main className="filewisely-content" data-file-kind={view}>
          {view === "welcome" ? <div className="filewisely-welcome" data-testid="filewisely-welcome"><MarkWiselyWindow target={target} sessionId={target.kind === "ssh" ? target.sessionId : undefined} hostKey={target.kind === "ssh" ? target.sessionId : "local"} embedded showTabs={false} onOpenFile={(path) => void openPath(path)} /></div> : null}
          {view === "editor" ? <EditorWiselyWindow target={target} embedded showTabs={false} /> : null}
          {view === "markdown" ? <MarkWiselyWindow target={target} sessionId={target.kind === "ssh" ? target.sessionId : undefined} hostKey={target.kind === "ssh" ? target.sessionId : "local"} embedded showTabs={false} onOpenFile={(path) => void openPath(path)} /> : null}
          <FileWiselyImageNav target={target} path={view === "preview" ? activePath : null} onNavigate={(path) => void stepImage(path)}>
          <FileWiselyKeptPreviews
            paths={previewTabs.map((tab) => tab.path)}
            activePath={activePath}
            showPreviews={view === "preview"}
            warmPdfPaths={warmPdfPaths}
            renderPath={(path, shown) => (
              <FileWiselyKeptRemote
                target={target}
                path={path}
                sizeBytes={textBytesByPath[path] ?? null}
                shown={shown}
                onPdfEngineReady={(readyPath) => {
                  setOpeningPdfPath((current) => (current === readyPath ? null : current));
                }}
              />
            )}
          />
          </FileWiselyImageNav>
          {openingPdfPath ? (
            <div className="filewisely-pdf-opening-shell" data-testid="filewisely-pdf-opening-shell">
              <PdfOpeningStatus
                label={extensionOfPath(openingPdfPath) === "pdf" ? tp("openingPdf") : t("fileWisely.loadingPreview")}
              />
            </div>
          ) : null}
          {view === "unsupported" ? <div className="empty-state filewisely-message" role="status">{t("fileWisely.unsupportedPreview")}</div> : null}
          {pendingEditorCloseId ? <div className="editorwisely-confirm" role="dialog" aria-modal="true"><p>{t("editor.unsavedClose")}</p><button type="button" onClick={() => setPendingEditorCloseId(null)}>{t("editor.cancel")}</button><button type="button" onClick={() => void resolveEditorClose(false)}>{t("editor.discard")}</button><button type="button" onClick={() => void resolveEditorClose(true)}>{t("editor.save")}</button></div> : null}
          {tabMenu ? <TabContextMenu x={tabMenu.x} y={tabMenu.y} tabIndex={tabMenu.index} tabCount={fileTabs.length} onClose={() => setTabMenu(null)} onCloseTab={() => void applyTabMenu("close")} onCloseOthers={() => void applyTabMenu("others")} onCloseLeft={() => void applyTabMenu("left")} onCloseRight={() => void applyTabMenu("right")} onCloseAll={() => void applyTabMenu("all")} /> : null}
        </main>
        {treeFolderPicker ? <div className="markwisely-open-backdrop" data-testid="filewisely-tree-folder-backdrop">
          <MarkWiselyFilePicker
            key={`tree-folder:${key}`}
            target={target}
            sessionId={target.kind === "ssh" ? target.sessionId : undefined}
            mode="directory"
            initialPath={treeFolderPicker.initialPath ?? undefined}
            onCancel={() => setTreeFolderPicker(null)}
            onSelect={(path) => {
              setTreeFolderPicker(null);
              setTreeRootRequest((current) => ({ path, nonce: (current?.nonce ?? 0) + 1 }));
            }}
          />
        </div> : null}
      </div>
    </DesktopAppWindow>
  );
}
