import type { LocalFsEntry } from "../types";
import { parentLocalPath } from "./localFsApi";

/** Normalizes separators, trailing slashes, and Windows drive casing for path comparisons. */
export function normalizeTreePath(path: string): string {
  const normalized = path.replace(/\\/g, "/");
  const keepDriveRoot = /^[a-z]:\/$/i.test(normalized);
  const trimmed = normalized.length > 1 && !keepDriveRoot ? normalized.replace(/\/+$/, "") : normalized;
  return /^[a-z]:/i.test(trimmed) ? trimmed.toLowerCase() : trimmed;
}

export function isSameOrDescendantPath(path: string, root: string): boolean {
  const normalizedPath = normalizeTreePath(path);
  const normalizedRoot = normalizeTreePath(root);
  if (normalizedPath === normalizedRoot) return true;
  const prefix = normalizedRoot.endsWith("/") ? normalizedRoot : `${normalizedRoot}/`;
  return normalizedPath.startsWith(prefix);
}

/** Last path segment of a folder, or the whole path when it is a filesystem root. */
export function treeFolderName(path: string): string {
  const segments = path.split(/[\\/]/).filter(Boolean);
  const isDriveRoot = segments.length === 1 && /^[a-z]:$/i.test(segments[0]);
  return segments.length === 0 || isDriveRoot ? path : segments[segments.length - 1];
}

/** Picks the deepest known root containing the file, or the file's own folder when none does. */
export function chooseTreeRoot(roots: string[], activePath: string | null): string | null {
  if (!activePath) return roots[0] ?? null;
  const matchingRoots = roots.filter((root) => isSameOrDescendantPath(activePath, root));
  if (matchingRoots.length) return [...matchingRoots].sort((left, right) => right.length - left.length)[0];
  return parentLocalPath(activePath);
}

/**
 * Keeps the tree where the user left it: the root only changes when the active
 * file is outside it, so switching files never discards expanded folders.
 */
export function treeRootForActivePath(currentRoot: string | null, roots: string[], activePath: string | null): string | null {
  if (currentRoot && (!activePath || isSameOrDescendantPath(activePath, currentRoot))) return currentRoot;
  return chooseTreeRoot(roots, activePath);
}

/** Folder names to expand, in order, to reveal `filePath` below `rootPath`. */
export function directoryNamesBetween(rootPath: string, filePath: string): string[] | null {
  if (!isSameOrDescendantPath(filePath, rootPath)) return null;
  const rootParts = normalizeTreePath(rootPath).split("/").filter(Boolean);
  const fileParts = filePath.replace(/\\/g, "/").split("/").filter(Boolean);
  if (rootParts.length >= fileParts.length) return null;
  return fileParts.slice(rootParts.length, -1);
}

export const TREE_MIN_WIDTH = 180;
export const TREE_DEFAULT_WIDTH = 240;
const TREE_MAX_WORKSPACE_FRACTION = 0.6;

/** Limits the tree to a usable width that still leaves room for the document. */
export function clampTreeWidth(width: number, workspaceWidth: number): number {
  if (!Number.isFinite(width)) return TREE_DEFAULT_WIDTH;
  const max = Math.max(TREE_MIN_WIDTH, Math.floor(workspaceWidth * TREE_MAX_WORKSPACE_FRACTION));
  return Math.min(max, Math.max(TREE_MIN_WIDTH, Math.round(width)));
}

export function sortTreeEntries(entries: LocalFsEntry[]): LocalFsEntry[] {
  return entries
    .filter((entry) => entry.kind === "directory" || entry.kind === "file")
    .sort((a, b) => a.kind === b.kind
      ? a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true })
      : a.kind === "directory" ? -1 : 1);
}
