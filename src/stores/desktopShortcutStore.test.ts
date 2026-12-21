import { beforeEach, describe, expect, it } from "vitest";
import { useDesktopShortcutStore } from "./desktopShortcutStore";

describe("desktop folder shortcuts", () => {
  beforeEach(() => {
    localStorage.clear();
    useDesktopShortcutStore.setState({ byTarget: {} });
  });

  it("keeps local and SSH shortcuts apart and ignores a duplicate path", () => {
    const store = useDesktopShortcutStore.getState();
    store.addShortcut("local", "/Users/me/Docs", "Docs");
    store.addShortcut("local", "/Users/me/Docs", "Docs");
    store.addShortcut("ssh:host-1", "/home/e2e/photos", "photos");
    expect(useDesktopShortcutStore.getState().shortcutsFor("local")).toEqual([
      { path: "/Users/me/Docs", name: "Docs" },
    ]);
    expect(useDesktopShortcutStore.getState().shortcutsFor("ssh:host-1")).toEqual([
      { path: "/home/e2e/photos", name: "photos" },
    ]);
  });

  it("removes only the shortcut on that desktop", () => {
    const store = useDesktopShortcutStore.getState();
    store.addShortcut("local", "/Users/me/Docs", "Docs");
    store.addShortcut("ssh:host-1", "/home/e2e/photos", "photos");
    store.removeShortcut("local", "/Users/me/Docs");
    expect(useDesktopShortcutStore.getState().shortcutsFor("local")).toEqual([]);
    expect(useDesktopShortcutStore.getState().shortcutsFor("ssh:host-1")).toEqual([
      { path: "/home/e2e/photos", name: "photos" },
    ]);
  });
});
