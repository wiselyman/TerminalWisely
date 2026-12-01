import { recognizedEditorLanguage } from "./editorWiselyText";
import { extensionOfPath, MAX_TEXT_PREVIEW_BYTES, previewKindFromExtension } from "./fileType";

export type FileWiselyView = "editor" | "markdown" | "preview" | "unsupported";

/** Selects the existing desktop content surface for a path without duplicating file-type rules. */
export function fileWiselyViewForPath(path: string, sizeBytes?: number | null): FileWiselyView {
  const kind = previewKindFromExtension(extensionOfPath(path));
  if (kind === "markdown") return "markdown";
  if (kind === "text" || kind === "html" || kind === "csv") return "editor";
  if (kind === "unsupported") {
    const recognized = recognizedEditorLanguage(path);
    if (recognized === "markdown") return "markdown";
    if (recognized) return "editor";
    if (sizeBytes != null && sizeBytes <= MAX_TEXT_PREVIEW_BYTES) return "editor";
    return "unsupported";
  }
  return "preview";
}

/** How FileWisely should create a new named file. Preview and unknown types are refused. */
export function fileWiselyCreateKind(path: string): "markdown" | "editor" | "reject" {
  const view = fileWiselyViewForPath(path);
  if (view === "markdown") return "markdown";
  if (view === "editor") return "editor";
  return "reject";
}
