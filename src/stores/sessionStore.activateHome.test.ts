import { beforeEach, describe, expect, it, vi } from "vitest";

const parkBrowserOverlays = vi.fn();
const captureHostWorkspace = vi.fn();
const openManagedHome = vi.fn();

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("./hostWorkspaceMemory", () => ({
  captureHostWorkspace,
  discardHostWorkspace: vi.fn(),
  migrateHostWorkspace: vi.fn(),
  restoreHostWorkspace: vi.fn(),
  parkBrowserOverlays,
}));
vi.mock("./managedEntityStore", () => ({
  focusManagedEntity: vi.fn(),
  openManagedHome,
}));
vi.mock("./localFsStore", () => ({
  useLocalFsStore: { getState: () => ({ close: vi.fn() }) },
}));
vi.mock("./toastStore", () => ({
  useToastStore: { getState: () => ({ pushToast: vi.fn() }) },
}));

describe("sessionStore.activateHome", () => {
  beforeEach(() => {
    vi.resetModules();
    parkBrowserOverlays.mockClear();
    captureHostWorkspace.mockClear();
    openManagedHome.mockClear();
  });

  it("parks the host browser overlay when leaving an SSH tab for Home", async () => {
    const { useSessionStore } = await import("./sessionStore");
    useSessionStore.setState({
      activeTabId: "host-a",
      tabs: [
        {
          id: "host-a",
          title: "a",
          active: true,
          kind: "ssh",
        } as never,
      ],
    });

    useSessionStore.getState().activateHome();

    expect(captureHostWorkspace).toHaveBeenCalledWith("host-a");
    expect(parkBrowserOverlays).toHaveBeenCalledTimes(1);
    expect(openManagedHome).toHaveBeenCalled();
    expect(useSessionStore.getState().activeTabId).toBeNull();
  });
});
