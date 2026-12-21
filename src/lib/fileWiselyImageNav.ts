import type { LocalFsEntry } from "../types";
import { extensionOfPath, previewKindFromExtension } from "./fileType";

const nameCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function parentPath(path: string): string {
  const normalized = path.replace(/\\/g, "/");
  const index = normalized.lastIndexOf("/");
  if (index <= 0) return "/";
  return normalized.slice(0, index);
}

export function siblingImagePaths(
  entries: Array<Pick<LocalFsEntry, "name" | "path" | "kind">>,
  currentPath: string,
): string[] {
  const folder = parentPath(currentPath);
  return entries
    .filter((entry) => entry.kind === "file")
    .filter((entry) => parentPath(entry.path) === folder)
    .filter((entry) => previewKindFromExtension(extensionOfPath(entry.path)) === "image")
    .sort((left, right) => nameCollator.compare(left.name, right.name))
    .map((entry) => entry.path);
}

export function neighborImagePath(
  paths: string[],
  currentPath: string,
  direction: "prev" | "next",
): string | null {
  const index = paths.indexOf(currentPath);
  if (index < 0) return null;
  const nextIndex = direction === "prev" ? index - 1 : index + 1;
  return paths[nextIndex] ?? null;
}
