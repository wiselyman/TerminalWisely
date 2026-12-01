import { useDesktopStore } from "../stores/desktopStore";

let revision = 0;
const queue: string[] = [];
const listeners = new Set<() => void>();

function publish() {
  revision += 1;
  for (const listener of listeners) listener();
}

/** Launch FileWisely on the current desktop target and queue this path. */
export function requestFileWiselyOpen(path: string) {
  const desktop = useDesktopStore.getState();
  if (!desktop.target) return;
  desktop.launchApp("filewisely");
  queue.push(path);
  publish();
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
