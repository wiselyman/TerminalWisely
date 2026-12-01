import { previewTabId } from "../stores/previewTypes";

export type FileWiselyWelcomeTool = "editor" | "markdown" | null;

/** Preview selection owned by one desktop target. Paths are not shared across hosts. */
export type FileWiselyPreviewMemory = {
  activePath: string | null;
  welcomeTool: FileWiselyWelcomeTool;
  textBytesByPath: Record<string, number>;
};

export type FileWiselyPreviewMemories = Record<string, FileWiselyPreviewMemory>;

export function fileWiselyPreviewBase(
  memories: FileWiselyPreviewMemories,
  targetKey: string,
  initialPath: string | null,
): FileWiselyPreviewMemory {
  const stored = memories[targetKey];
  if (stored) return stored;
  return { activePath: initialPath, welcomeTool: null, textBytesByPath: {} };
}

export function withFileWiselyPreviewMemory(
  memories: FileWiselyPreviewMemories,
  targetKey: string,
  initialPath: string | null,
  update: (current: FileWiselyPreviewMemory) => FileWiselyPreviewMemory,
): FileWiselyPreviewMemories {
  return {
    ...memories,
    [targetKey]: update(fileWiselyPreviewBase(memories, targetKey, initialPath)),
  };
}

/** The preview tab for this session and path. Another session's tab is never a fallback. */
export function fileWiselyRemoteTab<T extends { id: string }>(
  tabs: readonly T[],
  sessionId: string,
  path: string,
): T | null {
  const id = previewTabId(sessionId, path);
  return tabs.find((tab) => tab.id === id) ?? null;
}
