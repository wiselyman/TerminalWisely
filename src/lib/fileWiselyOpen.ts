import { useDesktopStore } from "../stores/desktopStore";
import {
  boundsForCascade,
  cascadeDesktopFrame,
  framesNearlyEqual,
  type DesktopWindowFrame,
} from "./desktopWindowFrame";

let revision = 0;
const queue: string[] = [];
const listeners = new Set<() => void>();
let preferCollapsedTree = false;

function publish() {
  revision += 1;
  for (const listener of listeners) listener();
}

function placeWorkbenchBesideFiles(filesFrame: DesktopWindowFrame) {
  const desktop = useDesktopStore.getState();
  const current = desktop.frames.filewisely;
  if (current && !framesNearlyEqual(current, filesFrame)) return;
  desktop.setAppFrame(
    "filewisely",
    cascadeDesktopFrame(filesFrame, boundsForCascade(filesFrame)),
  );
}

/** Launch FileWisely on the current desktop target and queue this path. */
export function requestFileWiselyOpen(path: string) {
  const desktop = useDesktopStore.getState();
  if (!desktop.target) return;
  preferCollapsedTree = true;
  desktop.launchApp("filewisely");
  const after = useDesktopStore.getState();
  const files = after.apps.files;
  const filesFrame = after.frames.files;
  if (files?.open && !files.minimized && filesFrame) {
    placeWorkbenchBesideFiles(filesFrame);
  }
  queue.push(path);
  publish();
}

export function peekFileWiselyPreferCollapsedTree(): boolean {
  return preferCollapsedTree;
}

/** Read-and-clear the Files→Workbench collapsed-tree preference. */
export function consumeFileWiselyPreferCollapsedTree(): boolean {
  const value = preferCollapsedTree;
  preferCollapsedTree = false;
  return value;
}

export function subscribeFileWiselyOpen(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function peekFileWiselyOpenRevision(): number {
  return revision;
}

export function drainFileWiselyOpen(): string | null {
  const path = queue.shift();
  if (path === undefined) return null;
  publish();
  return path;
}
