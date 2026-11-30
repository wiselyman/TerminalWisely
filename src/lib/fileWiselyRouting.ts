import { extensionOfPath, previewKindFromExtension } from "./fileType";

export type FileWiselyView = "editor" | "markdown" | "preview" | "unsupported";

/** Selects the existing desktop content surface for a path without duplicating file-type rules. */
export function fileWiselyViewForPath(path: string): FileWiselyView {
  const kind = previewKindFromExtension(extensionOfPath(path));
  if (kind === "markdown") return "markdown";
  if (kind === "text" || kind === "html" || kind === "csv") return "editor";
  if (kind === "unsupported") return "unsupported";
  return "preview";
}

/** How FileWisely should create a new named file. Preview and unknown types are refused. */
export function fileWiselyCreateKind(path: string): "markdown" | "editor" | "reject" {
  const view = fileWiselyViewForPath(path);
  if (view === "markdown") return "markdown";
  if (view === "editor") return "editor";
  return "reject";
}
