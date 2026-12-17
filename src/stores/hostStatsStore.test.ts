import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("./findStore", () => ({ useFindStore: { getState: () => ({ close: vi.fn() }) } }));
vi.mock("./taskManagerStore", () => ({
  useTaskManagerStore: { getState: () => ({ close: vi.fn() }) },
}));
vi.mock("./sessionStore", () => ({
  useSessionStore: {
    getState: () => ({
      disconnectedSessionIds: new Set(),
      tabs: [],
      updateSessionMetadata: vi.fn(),
    }),
  },
}));
vi.mock("../lib/workspacePanelWidth", () => ({
  readWorkspacePanelWidth: () => 320,
  setWorkspacePanelWidth: (w: number) => w,
  subscribeWorkspacePanelWidth: () => () => {},
}));

const sampleSnapshot = {
  hostname: "board",
  os_name: "Linux",
  os_version: null,
  kernel_version: "6.1",
  arch: "aarch64",
  timezone: "UTC",
  cpu_usage_percent: 12,
  cpu_core_count: 4,
  memory_total_bytes: 1_024_000,
  memory_used_bytes: 512_000,
  swap_total_bytes: 0,
  swap_used_bytes: 0,
  load_avg: [0.5, 0.4, 0.3],
  uptime_secs: 100,
  process_count: 40,
  logged_in_users: [],
  disks: [],
  networks: [],
  disk_io: { read_bytes: 0, write_bytes: 0 },
  sampled_at: Date.now(),
};

describe("hostStatsStore single-flight", () => {
  beforeEach(() => {
    vi.resetModules();
    invoke.mockReset();
  });

  it("skips a second fetchStats while the first is still in flight", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    invoke.mockImplementation(async (command: string) => {
      if (command === "get_host_stats") {
        await gate;
        return sampleSnapshot;
      }
      throw new Error(`unexpected ${command}`);
    });

    const { useHostStatsStore, resetHostStatsPollBackoff } = await import("./hostStatsStore");
    resetHostStatsPollBackoff();
    useHostStatsStore.getState().resetForSession();

    const first = useHostStatsStore.getState().fetchStats("sess-1", { initial: true });
    const second = useHostStatsStore.getState().fetchStats("sess-1");
    await second;
    expect(invoke).toHaveBeenCalledTimes(1);

    release();
    await first;
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(useHostStatsStore.getState().snapshot?.hostname).toBe("board");
  });
});
