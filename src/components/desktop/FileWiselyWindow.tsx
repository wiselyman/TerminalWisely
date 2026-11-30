import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { PanelLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DesktopTarget } from "../../lib/desktopTarget";
import { desktopTargetKey } from "../../lib/desktopTarget";
import { fileWiselyViewForPath } from "../../lib/fileWiselyRouting";
import { mergeFileWiselyTabs, nextActivePathAfterClose, storePathToFollow, type FileWiselyTab } from "../../lib/fileWiselyTabs";
import { TREE_DEFAULT_WIDTH, clampTreeWidth } from "../../lib/fileWiselyTree";
import { useEditorWiselyStore, type EditorDocument } from "../../stores/editorWiselyStore";
import { useMarkWiselyStore, type MarkWiselyDocument } from "../../stores/markWiselyStore";
import { previewTabId } from "../../stores/previewTypes";
import { usePreviewStore } from "../../stores/previewStore";
import { DesktopAppWindow } from "./DesktopAppWindow";
import { EditorWiselyTree, type TreeRootRequest } from "./EditorWiselyTree";
import { EditorWiselyWindow } from "./EditorWiselyWindow";
import { MarkWiselyFilePicker } from "./MarkWiselyFilePicker";
import { MarkWiselyWindow } from "./MarkWiselyWindow";
import { NativePdfPreview } from "../preview/NativePdfPreview";
import { OfvReadonlyPreview } from "../preview/OfvReadonlyPreview";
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
  const key = desktopTargetKey(target);
  const editorDocs = useEditorWiselyStore((state) => state.docs[key] ?? EMPTY_EDITOR_DOCUMENTS);
  const editorActiveId = useEditorWiselyStore((state) => state.active[key] ?? null);
  const markdownDocuments = useMarkWiselyStore((state) => state.openDocuments[key] ?? EMPTY_MARKDOWN_DOCUMENTS);
  const markdownDocument = useMarkWiselyStore((state) => {
    const activeId = state.activeDocumentIds[key];
    return state.openDocuments[key]?.find((document) => document.documentId === activeId) ?? null;
  });
  const activeEditorPath = editorDocs.find((document) => document.id === editorActiveId)?.path ?? null;
  const [activePath, setActivePath] = useState<string | null>(activeEditorPath ?? markdownDocument?.path ?? null);
  const [welcomeTool, setWelcomeTool] = useState<"editor" | "markdown" | null>(null);
  const [pendingEditorCloseId, setPendingEditorCloseId] = useState<string | null>(null);
  const [treeOpen, setTreeOpen] = useState(true);
  const [treeWidth, setTreeWidth] = useState(readStoredTreeWidth);
  const [treeFolderPicker, setTreeFolderPicker] = useState<{ initialPath: string | null } | null>(null);
  const [treeRootRequest, setTreeRootRequest] = useState<TreeRootRequest | null>(null);
  const [previewTabsByTarget, setPreviewTabsByTarget] = useState<Record<string, PreviewTab[]>>({});
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const previewTabs = previewTabsByTarget[key] ?? [];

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
  const remotePreviewTabId = target.kind === "ssh" && activePath ? previewTabId(target.sessionId, activePath) : null;
  const remotePreview = usePreviewStore((state) => remotePreviewTabId ? state.tabs.find((tab) => tab.id === remotePreviewTabId) ?? null : null);
  const view = useMemo(() => activePath ? fileWiselyViewForPath(activePath) : welcomeTool ?? "welcome", [activePath, welcomeTool]);
  const fileTabs = mergeFileWiselyTabs(
    editorDocs.map((document) => ({ id: document.id, path: document.path, dirty: document.text !== document.savedText })),
    markdownDocuments.map((document) => ({ id: document.documentId, path: document.path, dirty: document.text !== document.savedText })),
    previewTabs.map((tab) => ({ id: tab.id, path: tab.path, dirty: false })),
  );

  const activateFileTab = (tab: FileWiselyTab) => {
    setWelcomeTool(null);
    setActivePath(tab.path);
    if (tab.kind === "editor") useEditorWiselyStore.getState().activate(target, tab.id);
    else if (tab.kind === "markdown") useMarkWiselyStore.getState().activateDocument(key, tab.id);
  };

  const showPathAfterClose = (tab: FileWiselyTab) => {
    const next = nextActivePathAfterClose(fileTabs, tab, {
      editor: editorActiveId,
      markdown: markdownDocument?.documentId ?? null,
      preview: previewTabs.find((item) => item.path === activePath)?.id ?? null,
    });
    setActivePath(next);
    if (!next) {
      setWelcomeTool(null);
      return;
    }
    const nextTab = fileTabs.find((item) => item.path === next && !(item.kind === tab.kind && item.id === tab.id));
    if (nextTab?.kind === "editor") useEditorWiselyStore.getState().activate(target, nextTab.id);
    else if (nextTab?.kind === "markdown") useMarkWiselyStore.getState().activateDocument(key, nextTab.id);
  };

  const closeFileTab = async (tab: FileWiselyTab) => {
    const wasActive = activePath === tab.path;
    if (tab.kind === "preview") {
      setPreviewTabsByTarget((current) => ({ ...current, [key]: (current[key] ?? []).filter((item) => item.id !== tab.id) }));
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
    const latest = flushPreviewEditor(`markwisely-${key}`);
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

  const previousEditorPathRef = useRef(activeEditorPath);
  const previousMarkdownPathRef = useRef(markdownDocument?.path ?? null);
  const previousEditorPathsRef = useRef(editorDocs.map((document) => document.path));
  const previousMarkdownPathsRef = useRef(markdownDocuments.map((document) => document.path));
  useEffect(() => {
    const next = storePathToFollow({
      view: activePath ? view : "welcome",
      activeEditorPath,
      activeMarkdownPath: markdownDocument?.path ?? null,
      previousEditorPath: previousEditorPathRef.current,
      previousMarkdownPath: previousMarkdownPathRef.current,
      previousEditorPaths: previousEditorPathsRef.current,
      previousMarkdownPaths: previousMarkdownPathsRef.current,
    });
    previousEditorPathRef.current = activeEditorPath;
    previousMarkdownPathRef.current = markdownDocument?.path ?? null;
    previousEditorPathsRef.current = editorDocs.map((document) => document.path);
    previousMarkdownPathsRef.current = markdownDocuments.map((document) => document.path);
    if (next && next !== activePath) setActivePath(next);
  }, [activeEditorPath, activePath, editorDocs, markdownDocument?.path, markdownDocuments, view]);

  const openPath = async (path: string) => {
    setWelcomeTool(null);
    setActivePath(path);
    const nextView = fileWiselyViewForPath(path);
    if (nextView === "preview") {
      setPreviewTabsByTarget((current) => {
        const existing = current[key] ?? [];
        return existing.some((tab) => tab.path === path) ? current : { ...current, [key]: [...existing, { id: path, path }] };
      });
    }
    if (nextView === "markdown") {
      await useMarkWiselyStore.getState().openDocument({
        target,
        sessionId: target.kind === "ssh" ? target.sessionId : undefined,
        hostKey: target.kind === "local" ? "local" : target.sessionId,
        path,
      });
    } else if (nextView === "editor") {
      await useEditorWiselyStore.getState().open(target, path);
    } else if (nextView === "preview" && target.kind === "ssh") {
      const store = usePreviewStore.getState();
      await store.openPreview(target.sessionId, path);
      usePreviewStore.getState().minimizePreview();
    }
  };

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
      panelTestId="editorwisely-window"
      floatTestId="editorwisely-window-float"
      minimizeTestId="editorwisely-minimize"
      maximizeTestId="editorwisely-maximize"
      closeTestId="editorwisely-close"
      bodyClassName="filewisely-window"
      showWindowTitle
      onCloseRequest={async () => {
        const latestMarkdown = flushPreviewEditor(`markwisely-${key}`);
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
        return true;
      }}
      headerLeadingActions={fileTabs.length ? <div className="editorwisely-tabs filewisely-document-tabs" role="tablist" data-testid="filewisely-document-tabs">{fileTabs.map((tab) => { const name = tab.path.split(/[\\/]/).pop() ?? tab.path; return <span className={`editorwisely-tab${activePath === tab.path ? " active" : ""}`} key={`${tab.kind}:${tab.id}`}><button type="button" role="tab" aria-selected={activePath === tab.path} onClick={() => activateFileTab(tab)}>{name}{tab.dirty ? " ●" : ""}</button><button type="button" aria-label={closeTabLabel(tab, name, t)} onClick={() => void closeFileTab(tab)}>×</button></span>; })}</div> : undefined}
    >
      <div className="filewisely-workspace" data-testid="filewisely-workspace" ref={workspaceRef}>
        {treeOpen ? <EditorWiselyTree
          target={target}
          activePath={activePath}
          onOpen={(path) => void openPath(path)}
          width={treeWidth}
          requestedRoot={treeRootRequest}
          onChooseFolder={(currentRoot) => setTreeFolderPicker({ initialPath: currentRoot })}
          headerLeading={treeToggle}
        /> : treeToggle}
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
          {view === "preview" && activePath?.toLowerCase().endsWith(".pdf") ? <div className="filewisely-native-pdf" data-testid="filewisely-native-pdf">{target.kind === "local" ? <NativePdfPreview path={activePath} fileName={activePath.split(/[\\/]/).pop() ?? activePath} /> : remotePreview?.loading ? <div role="status">{t("fileWisely.loadingPreview")}</div> : remotePreview?.error ? <div role="alert">{remotePreview.error}</div> : remotePreview?.data?.local_cache_path ? <NativePdfPreview path={remotePreview.data.local_cache_path} fileName={remotePreview.data.filename} /> : <div role="status">{t("fileWisely.waitingPreview")}</div>}</div> : null}
          {view === "preview" && !activePath?.toLowerCase().endsWith(".pdf") ? <div className="filewisely-image-preview" data-testid="filewisely-image-preview">{target.kind === "local" ? <OfvReadonlyPreview path={activePath ?? ""} fileName={activePath?.split(/[\\/]/).pop() ?? ""} /> : remotePreview?.loading ? <div role="status">{t("fileWisely.loadingPreview")}</div> : remotePreview?.error ? <div role="alert">{remotePreview.error}</div> : remotePreview?.data?.local_cache_path ? <OfvReadonlyPreview path={remotePreview.data.local_cache_path} fileName={remotePreview.data.filename} /> : <div role="status">{t("fileWisely.waitingPreview")}</div>}</div> : null}
          {view === "unsupported" ? <div className="filewisely-message" role="status">{t("fileWisely.unsupportedPreview")}</div> : null}
          {pendingEditorCloseId ? <div className="editorwisely-confirm" role="dialog" aria-modal="true"><p>{t("editor.unsavedClose")}</p><button type="button" onClick={() => setPendingEditorCloseId(null)}>{t("editor.cancel")}</button><button type="button" onClick={() => void resolveEditorClose(false)}>{t("editor.discard")}</button><button type="button" onClick={() => void resolveEditorClose(true)}>{t("editor.save")}</button></div> : null}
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
