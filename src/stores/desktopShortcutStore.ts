import { create } from "zustand";

export type DesktopShortcut = { path: string; name: string };

const STORAGE_KEY = "tw.desktop.shortcuts";

function loadShortcuts(): Record<string, DesktopShortcut[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DesktopShortcut[]>;
    if (!parsed || typeof parsed !== "object") return {};
    const next: Record<string, DesktopShortcut[]> = {};
    for (const [targetKey, shortcuts] of Object.entries(parsed)) {
      if (!Array.isArray(shortcuts)) continue;
      next[targetKey] = shortcuts.filter(
        (item) => item && typeof item.path === "string" && typeof item.name === "string",
      );
    }
    return next;
  } catch {
    return {};
  }
}

function saveShortcuts(byTarget: Record<string, DesktopShortcut[]>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(byTarget));
  } catch {
    // Shortcuts stay in memory when storage is unavailable.
  }
}

type DesktopShortcutState = {
  byTarget: Record<string, DesktopShortcut[]>;
  pendingOpen: { targetKey: string; path: string } | null;
  shortcutsFor: (targetKey: string) => DesktopShortcut[];
  addShortcut: (targetKey: string, path: string, name: string) => void;
  removeShortcut: (targetKey: string, path: string) => void;
  requestOpenFolder: (targetKey: string, path: string) => void;
  consumeOpenFolder: (targetKey: string) => string | null;
};

export const useDesktopShortcutStore = create<DesktopShortcutState>((set, get) => ({
  byTarget: loadShortcuts(),
  pendingOpen: null,
  shortcutsFor: (targetKey) => get().byTarget[targetKey] ?? [],
  requestOpenFolder: (targetKey, path) => set({ pendingOpen: { targetKey, path } }),
  consumeOpenFolder: (targetKey) => {
    const pending = get().pendingOpen;
    if (!pending || pending.targetKey !== targetKey) return null;
    set({ pendingOpen: null });
    return pending.path;
  },
  addShortcut: (targetKey, path, name) => {
    const current = get().byTarget[targetKey] ?? [];
    if (current.some((item) => item.path === path)) return;
    const byTarget = {
      ...get().byTarget,
      [targetKey]: [...current, { path, name }],
    };
    saveShortcuts(byTarget);
    set({ byTarget });
  },
  removeShortcut: (targetKey, path) => {
    const current = get().byTarget[targetKey] ?? [];
    const byTarget = {
      ...get().byTarget,
      [targetKey]: current.filter((item) => item.path !== path),
    };
    saveShortcuts(byTarget);
    set({ byTarget });
  },
}));
