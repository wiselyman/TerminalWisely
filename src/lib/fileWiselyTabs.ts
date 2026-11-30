export type FileWiselyTabKind = "editor" | "markdown" | "preview";

export type FileWiselyTab = {
  kind: FileWiselyTabKind;
  id: string;
  path: string;
  dirty: boolean;
};

type FileTabInput = { id: string; path: string; dirty: boolean };

export type FileWiselyStoreView = "welcome" | "editor" | "markdown" | "preview" | "unsupported";

const fallbackOrder: Record<FileWiselyTabKind, FileWiselyTabKind[]> = {
  editor: ["editor", "markdown", "preview"],
  markdown: ["markdown", "editor", "preview"],
  preview: ["preview", "editor", "markdown"],
};

/** Text tabs, then Markdown tabs, then preview tabs, each in the order they were opened. */
export function mergeFileWiselyTabs(editor: FileTabInput[], markdown: FileTabInput[], preview: FileTabInput[]): FileWiselyTab[] {
  return [
    ...editor.map((tab) => ({ ...tab, kind: "editor" as const })),
    ...markdown.map((tab) => ({ ...tab, kind: "markdown" as const })),
    ...preview.map((tab) => ({ ...tab, kind: "preview" as const })),
  ];
}

/**
 * Path to show after closing a tab. Another document of the same kind wins.
 * Otherwise text wins, then Markdown, then a preview. Within a kind, the
 * document that is already active stays; otherwise the last one is used.
 */
export function nextActivePathAfterClose(
  tabs: FileWiselyTab[],
  closing: { kind: FileWiselyTabKind; id: string },
  activeIds: { editor: string | null; markdown: string | null; preview: string | null },
): string | null {
  const remaining = tabs.filter((tab) => !(tab.kind === closing.kind && tab.id === closing.id));
  for (const kind of fallbackOrder[closing.kind]) {
    const ofKind = remaining.filter((tab) => tab.kind === kind);
    if (ofKind.length === 0) continue;
    const active = ofKind.find((tab) => tab.id === activeIds[kind]);
    return (active ?? ofKind[ofKind.length - 1]).path;
  }
  return null;
}

/**
 * Which store path should replace the current file. A preview stays where it
 * is until a store opens a file that was not already open, so choosing a PDF
 * or image is not pulled back to the text file beside it.
 */
export function storePathToFollow(input: {
  view: FileWiselyStoreView;
  activeEditorPath: string | null;
  activeMarkdownPath: string | null;
  previousEditorPath: string | null;
  previousMarkdownPath: string | null;
  previousEditorPaths: readonly string[];
  previousMarkdownPaths: readonly string[];
}): string | null {
  const editorChanged = input.activeEditorPath !== input.previousEditorPath;
  const markdownChanged = input.activeMarkdownPath !== input.previousMarkdownPath;
  if (input.view === "editor") return editorChanged ? input.activeEditorPath : null;
  if (input.view === "markdown") return markdownChanged ? input.activeMarkdownPath : null;
  if (input.view === "welcome") {
    if (editorChanged && input.activeEditorPath) return input.activeEditorPath;
    if (markdownChanged && input.activeMarkdownPath) return input.activeMarkdownPath;
    return null;
  }
  const editorIsNew = editorChanged && input.activeEditorPath !== null && !input.previousEditorPaths.includes(input.activeEditorPath);
  const markdownIsNew = markdownChanged && input.activeMarkdownPath !== null && !input.previousMarkdownPaths.includes(input.activeMarkdownPath);
  if (editorIsNew) return input.activeEditorPath;
  if (markdownIsNew) return input.activeMarkdownPath;
  return null;
}
