import { useEffect, useRef, useState } from "react";
import { tags } from "@lezer/highlight";
import { save as showSaveDialog } from "@tauri-apps/plugin-dialog";
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { closeBrackets } from "@codemirror/autocomplete";
import { HighlightStyle, defaultHighlightStyle, syntaxHighlighting, indentOnInput } from "@codemirror/language";
import { search, searchKeymap, openSearchPanel } from "@codemirror/search";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import { Play, Save, Search, FolderOpen, PanelLeft } from "lucide-react";
import type { DesktopTarget } from "../../lib/desktopTarget";
import { desktopTargetKey } from "../../lib/desktopTarget";
import { isWindowsHost } from "../../lib/hostOs";
import { queueLocalTerminalCommand } from "../../lib/localTerminalCommandBridge";
import { editorLanguageExtension } from "../../lib/editorWiselyLanguages";
import { buildRunScriptCommand, isRunnableScriptPath } from "../../lib/runShellScript";
import { editorWiselyDirectoryForPath, readEditorWiselyRecents } from "../../lib/editorWiselyRecents";
import { useEditorWiselyStore, type EditorDocument } from "../../stores/editorWiselyStore";
import { useDesktopStore } from "../../stores/desktopStore";
import { DesktopAppWindow } from "./DesktopAppWindow";
import { FileWiselyIcon } from "../WorkspaceToolIcons";
import { LocalFsEntryIcon } from "../LocalFsIcons";
import { MarkWiselyFilePicker } from "./MarkWiselyFilePicker";
import { EditorWiselyTree } from "./EditorWiselyTree";
import "./EditorWiselyWindow.css";

const EMPTY_DOCUMENTS: EditorDocument[] = [];

const darkEditorHighlight = HighlightStyle.define([
  { tag: [tags.comment, tags.meta], color: "var(--tw-fg-muted)" },
  { tag: [tags.keyword, tags.operator, tags.modifier], color: "var(--tw-accent-bright)" },
  { tag: [tags.string, tags.special(tags.string)], color: "#8fd9a8" },
  { tag: [tags.number, tags.bool, tags.null], color: "#e6c07b" },
  { tag: [tags.function(tags.variableName), tags.className, tags.typeName], color: "#9fc1ff" },
  { tag: [tags.propertyName, tags.attributeName], color: "#9fd0c8" },
  { tag: [tags.variableName, tags.name], color: "var(--tw-fg)" },
]);

function useDarkEditorTheme() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme !== "light");
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setDark(root.dataset.theme !== "light");
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

export function EditorWiselyWindow({ target, embedded = false, showTabs = true }: { target: DesktopTarget; embedded?: boolean; showTabs?: boolean }) {
  const { t } = useTranslation("tools");
  const key = desktopTargetKey(target);
  const docs = useEditorWiselyStore((s) => s.docs[key] ?? EMPTY_DOCUMENTS);
  const activeId = useEditorWiselyStore((s) => s.active[key] ?? null);
  const active = docs.find((d) => d.id === activeId) ?? null;
  const edit = useEditorWiselyStore((s) => s.edit);
  const save = useEditorWiselyStore((s) => s.save);
  const saveAsLocal = useEditorWiselyStore((s) => s.saveAsLocal);
  const activate = useEditorWiselyStore((s) => s.activate);
  const close = useEditorWiselyStore((s) => s.close);
  const closeApp = useDesktopStore((s) => s.closeApp);
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const [confirmClose, setConfirmClose] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [treeOpen, setTreeOpen] = useState(false);
  const [recentPaths, setRecentPaths] = useState(() => readEditorWiselyRecents(target));
  const dirty = docs.some((d) => d.text !== d.savedText);
  const darkTheme = useDarkEditorTheme();

  useEffect(() => {
    setRecentPaths(readEditorWiselyRecents(target));
  }, [key, docs.length, active?.path, target]);

  const openPath = async (path: string) => {
    await useEditorWiselyStore.getState().open(target, path);
    setRecentPaths(readEditorWiselyRecents(target));
    setPickerOpen(false);
  };
  const saveAs = async (doc: EditorDocument) => {
    const selectedPath = await showSaveDialog({ title: t("editor.saveAs"), defaultPath: doc.path });
    if (selectedPath) await saveAsLocal(doc.id, selectedPath);
  };

  useEffect(() => {
    if (!host.current || !active || active.loading) return;
    viewRef.current?.destroy();
    const lang = editorLanguageExtension(active.language);
    const state = EditorState.create({ doc: active.text, extensions: [lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(), history(), closeBrackets(), indentOnInput(), syntaxHighlighting(darkTheme ? darkEditorHighlight : defaultHighlightStyle, { fallback: true }), search(), ...(lang ? [lang] : []), keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]), EditorView.updateListener.of((update) => { if (update.docChanged) edit(target, active.id, update.state.doc.toString()); if (update.selectionSet) { const pos = update.state.selection.main.head; const line = update.state.doc.lineAt(pos); setCursor({ line: line.number, col: pos - line.from + 1 }); } }), EditorView.theme({ "&": { height: "100%", fontSize: "14px", color: "var(--tw-fg)", backgroundColor: "var(--tw-bg)" }, ".cm-scroller": { overflow: "auto", fontFamily: "var(--tw-mono-font, monospace)", backgroundColor: "var(--tw-bg)" }, ".cm-content": { caretColor: "var(--tw-fg)" }, ".cm-gutters": { backgroundColor: "var(--tw-surface)", color: "var(--tw-fg-muted)", border: "none" }, ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--tw-hover)" } }, { dark: darkTheme })] });
    viewRef.current = new EditorView({ state, parent: host.current });
    return () => { viewRef.current?.destroy(); viewRef.current = null; };
  }, [active?.id, active?.loading, darkTheme, target, edit]);

  useEffect(() => {
    if (!active || active.loading) return;
    const onSaveShortcut = (event: KeyboardEvent) => {
      if (event.altKey || event.shiftKey || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      event.stopPropagation();
      void save(target, active.id);
    };
    window.addEventListener("keydown", onSaveShortcut, true);
    return () => window.removeEventListener("keydown", onSaveShortcut, true);
  }, [active?.id, active?.loading, target, save]);

  const runActive = () => {
    if (!active) return;
    const shell = target.kind === "local" && isWindowsHost() ? "powershell" : "unix";
    const command = buildRunScriptCommand(active.path, null, null, shell);
    if (!command) return;
    useDesktopStore.getState().launchApp("terminal");
    if (target.kind === "ssh") {
      void invoke("insert_terminal_command", { request: { session_id: target.sessionId, command } }).catch(() => undefined);
      return;
    }
    queueLocalTerminalCommand(command);
  };
  const runnable = active ? isRunnableScriptPath(active.path, null, null, target.kind === "local" && isWindowsHost() ? "powershell" : "unix") : false;

  const requestClose = (id: string) => { const doc = docs.find((d) => d.id === id); if (doc && doc.text !== doc.savedText) setConfirmClose(id); else close(target, id); };
  return <DesktopAppWindow embedded={embedded} appId="filewisely" title={t("desktop.appFileWisely")} leading={<FileWiselyIcon />} panelTestId="editorwisely-window" floatTestId="editorwisely-window-float" minimizeTestId="editorwisely-minimize" maximizeTestId="editorwisely-maximize" closeTestId="editorwisely-close" bodyClassName="editorwisely-window filewisely-window" onCloseRequest={() => { if (dirty) { const id = active?.id; if (id) setConfirmClose(id); return false; } closeApp("filewisely"); return true; }} headerLeadingActions={showTabs ? <div className="editorwisely-tabs" role="tablist">{docs.map((doc) => { const name = doc.path.split(/[\\/]/).pop() ?? doc.path; return <span className={`editorwisely-tab${doc.id === activeId ? " active" : ""}`} key={doc.id}><button type="button" role="tab" aria-selected={doc.id === activeId} title={name} onClick={() => activate(target, doc.id)}><LocalFsEntryIcon kind="file" name={name} /><span>{name}{doc.text !== doc.savedText ? " ●" : ""}</span></button><button type="button" aria-label={t("editor.closeDocument", { name })} onClick={() => requestClose(doc.id)}>×</button></span>; })}</div> : undefined} headerActions={!embedded ? <button type="button" className="preview-toolbar-icon" title={t(treeOpen ? "editor.hideTree" : "editor.showTree")} aria-label={t(treeOpen ? "editor.hideTree" : "editor.showTree")} aria-pressed={treeOpen} data-testid="editorwisely-tree-toggle" onClick={() => setTreeOpen((open) => !open)}><PanelLeft size={16}/></button> : undefined}>
    <div className="editorwisely-workspace">
      {treeOpen ? <EditorWiselyTree target={target} activePath={active?.path ?? null} onOpen={(path) => void openPath(path)} /> : null}
      <main className="editorwisely-main">
        <div className="editorwisely-toolbar"><span className="editorwisely-toolbar-path">{active?.path ?? t("editor.empty")}</span><span className="editorwisely-toolbar-actions">{runnable ? <button type="button" className="preview-toolbar-icon" data-testid="editorwisely-run" title={t("editor.run")} aria-label={t("editor.run")} onClick={runActive}><Play size={16}/></button> : null}<button type="button" className="preview-toolbar-icon" title={t("editor.find")} aria-label={t("editor.find")} onClick={() => { if (viewRef.current) openSearchPanel(viewRef.current); }}><Search size={16}/></button><button type="button" className={`preview-toolbar-icon preview-toolbar-icon-primary${active && active.text !== active.savedText ? " dirty" : ""}`} data-testid="editorwisely-save" title={active?.saving ? t("editor.saving") : t("editor.save")} aria-label={active?.saving ? t("editor.saving") : t("editor.save")} aria-busy={active?.saving || undefined} onClick={() => void save(target)} disabled={!active || active.text === active.savedText}><Save size={16}/></button></span></div>
        {active?.error ? <div role="alert" className="editorwisely-error">{t(`editor.error.${active.error}`, { defaultValue: active.error })}{target.kind === "local" ? <button type="button" data-testid="editorwisely-save-as" onClick={() => void saveAs(active)}>{t("editor.saveAs")}</button> : null}</div> : null}
        {active ? active.loading ? <div className="editorwisely-loading" role="status">{t("editor.loading")}</div> : <div className="editorwisely-cm" ref={host} data-testid="editorwisely-editor"/> : <section className="editorwisely-home" data-testid="editorwisely-home"><header><FileWiselyIcon/><div><h2>{t("desktop.appFileWisely")}</h2><p>{t("editor.subtitle")}</p></div></header><button type="button" data-testid="editorwisely-open-document" onClick={() => setPickerOpen(true)}><FolderOpen/><span>{t("editor.openDocument")}</span></button><section><h3>{t("editor.recentTitle")}</h3>{recentPaths.length ? recentPaths.map((path) => <button type="button" className="editorwisely-recent" key={path} onClick={() => void openPath(path)}><strong>{path.split(/[\\/]/).pop()}</strong><small>{path}</small></button>) : <p>{t("editor.noRecentFiles")}</p>}</section></section>}
        {active ? <footer className="editorwisely-status"><span>{active.language}</span><span>Ln {cursor.line}, Col {cursor.col}</span><span>UTF-8{active.format.bom ? " BOM" : ""}</span><span>{active.format.newline === "\r\n" ? "CRLF" : "LF"}</span></footer> : null}
      </main>
    </div>
    {confirmClose ? <div className="editorwisely-confirm" role="dialog" aria-modal="true"><p>{t("editor.unsavedClose")}</p><button onClick={() => setConfirmClose(null)}>{t("editor.cancel")}</button><button onClick={() => { close(target, confirmClose); setConfirmClose(null); }}>{t("editor.discard")}</button><button onClick={async () => { const id = confirmClose; await save(target, id); const state = useEditorWiselyStore.getState(); const doc = state.docs[key]?.find((d) => d.id === id); if (doc && doc.text === doc.savedText) close(target, id); setConfirmClose(null); }}>{t("editor.save")}</button></div> : null}
    {pickerOpen ? <div className="markwisely-open-backdrop"><MarkWiselyFilePicker key={`editor:${key}`} target={target} sessionId={target.kind === "ssh" ? target.sessionId : undefined} mode="file" fileFilter="text" initialPath={editorWiselyDirectoryForPath(readEditorWiselyRecents(target)[0])} onCancel={() => setPickerOpen(false)} onSelect={(path) => void openPath(path)} /></div> : null}
  </DesktopAppWindow>;
}
