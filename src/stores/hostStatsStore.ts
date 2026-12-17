import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import { inferOsIdFromName } from "../lib/osLogos";
import { nextSshPollDelayMs } from "../lib/sshPollBackoff";
import type { HostStatsSnapshot } from "../types";
import { useFindStore } from "./findStore";
import { useSessionStore } from "./sessionStore";
import { useTaskManagerStore } from "./taskManagerStore";
import {
  readWorkspacePanelWidth,
  setWorkspacePanelWidth,
  subscribeWorkspacePanelWidth,
} from "../lib/workspacePanelWidth";

const HISTORY_LIMIT = 30;

let hostStatsInflight = false;
let lastHostStatsDurationMs = 0;
let lastHostLoad1: number | null = null;

/** Delay until the next host-stats poll for the active session. */
export function nextHostStatsPollDelayMs(): number {
  return nextSshPollDelayMs({
    lastDurationMs: lastHostStatsDurationMs,
    load1: lastHostLoad1,
  });
}

export function resetHostStatsPollBackoff(): void {
  lastHostStatsDurationMs = 0;
  lastHostLoad1 = null;
  hostStatsInflight = false;
}

export interface HostStatsHistoryPoint {
  cpu: number;
  mem: number;
  rx: number;
  tx: number;
}

export interface NetworkRates {
  rxBps: number;
  txBps: number;
}

export interface DiskIoRates {
  readBps: number;
  writeBps: number;
}

interface NetworkSample {
  rxBytes: number;
  txBytes: number;
  sampledAt: number;
}

interface DiskIoSample {
  readBytes: number;
  writeBytes: number;
  sampledAt: number;
}

interface HostStatsState {
  open: boolean;
  width: number;
  snapshot: HostStatsSnapshot | null;
  loading: boolean;
  error: string | null;
  lastUpdated: number | null;
  networkRates: NetworkRates | null;
  totalRxBytes: number;
  totalTxBytes: number;
  diskIoRates: DiskIoRates | null;
  totalDiskReadBytes: number;
  totalDiskWriteBytes: number;
  history: HostStatsHistoryPoint[];
  activeSessionId: string | null;
  prevNetworkSample: NetworkSample | null;
  prevDiskIoSample: DiskIoSample | null;
  setWidth: (width: number) => void;
  toggleOpen: () => void;
  close: () => void;
  resetForSession: () => void;
  fetchStats: (sessionId: string, options?: { initial?: boolean }) => Promise<void>;
}

function sumNetworkBytes(snapshot: HostStatsSnapshot) {
  return snapshot.networks.reduce(
    (acc, item) => ({
      rx: acc.rx + item.rx_bytes,
      tx: acc.tx + item.tx_bytes,
    }),
    { rx: 0, tx: 0 },
  );
}

export const useHostStatsStore = create<HostStatsState>((set, get) => ({
  open: false,
  width: readWorkspacePanelWidth(),
  snapshot: null,
  loading: false,
  error: null,
  lastUpdated: null,
  networkRates: null,
  totalRxBytes: 0,
  totalTxBytes: 0,
  diskIoRates: null,
  totalDiskReadBytes: 0,
  totalDiskWriteBytes: 0,
  history: [],
  activeSessionId: null,
  prevNetworkSample: null,
  prevDiskIoSample: null,

  setWidth: (width) => {
    const next = setWorkspacePanelWidth(width);
    set({ width: next });
  },

  toggleOpen: () => {
    set((state) => {
      const next = !state.open;
      if (next) {
        useTaskManagerStore.getState().close();
        useFindStore.getState().close();
      }
      return { open: next };
    });
  },

  close: () =>
    set({
      open: false,
      loading: false,
      error: null,
    }),

  resetForSession: () => {
    resetHostStatsPollBackoff();
    set({
      snapshot: null,
      error: null,
      lastUpdated: null,
      networkRates: null,
      totalRxBytes: 0,
      totalTxBytes: 0,
      diskIoRates: null,
      totalDiskReadBytes: 0,
      totalDiskWriteBytes: 0,
      history: [],
      prevNetworkSample: null,
      prevDiskIoSample: null,
    });
  },

  fetchStats: async (sessionId, options) => {
    if (hostStatsInflight) {
      return;
    }
    const initial = options?.initial ?? get().snapshot == null;
    if (initial) {
      set({ loading: true, error: null, activeSessionId: sessionId });
    }

    hostStatsInflight = true;
    const startedAt = Date.now();
    try {
      const snapshot = await invoke<HostStatsSnapshot>("get_host_stats", {
        request: { session_id: sessionId },
      });
      lastHostLoad1 = snapshot.load_avg?.[0] ?? null;
      const totals = sumNetworkBytes(snapshot);
      const memPercent =
        snapshot.memory_total_bytes > 0
          ? (snapshot.memory_used_bytes / snapshot.memory_total_bytes) * 100
          : 0;

      const prev = get().prevNetworkSample;
      let networkRates: NetworkRates | null = null;
      if (prev && snapshot.sampled_at > prev.sampledAt) {
        const deltaSec = (snapshot.sampled_at - prev.sampledAt) / 1000;
        if (deltaSec > 0) {
          networkRates = {
            rxBps: Math.max(0, (totals.rx - prev.rxBytes) / deltaSec),
            txBps: Math.max(0, (totals.tx - prev.txBytes) / deltaSec),
          };
        }
      }

      const diskTotals = snapshot.disk_io ?? { read_bytes: 0, write_bytes: 0 };
      const prevDisk = get().prevDiskIoSample;
      let diskIoRates: DiskIoRates | null = null;
      if (prevDisk && snapshot.sampled_at > prevDisk.sampledAt) {
        const deltaSec = (snapshot.sampled_at - prevDisk.sampledAt) / 1000;
        if (deltaSec > 0) {
          diskIoRates = {
            readBps: Math.max(
              0,
              (diskTotals.read_bytes - prevDisk.readBytes) / deltaSec,
            ),
            writeBps: Math.max(
              0,
              (diskTotals.write_bytes - prevDisk.writeBytes) / deltaSec,
            ),
          };
        }
      }

      const historyPoint: HostStatsHistoryPoint = {
        cpu: snapshot.cpu_usage_percent,
        mem: memPercent,
        rx: networkRates?.rxBps ?? 0,
        tx: networkRates?.txBps ?? 0,
      };

      const inferredOsId = inferOsIdFromName(snapshot.os_name);
      const tab = useSessionStore.getState().tabs.find((item) => item.id === sessionId);
      if (inferredOsId && tab && !tab.os_id) {
        useSessionStore.getState().updateSessionMetadata(sessionId, {
          os_id: inferredOsId,
          os_name: snapshot.os_name,
        });
      }

      set((state) => ({
        snapshot,
        loading: false,
        error: null,
        lastUpdated: Date.now(),
        networkRates,
        totalRxBytes: totals.rx,
        totalTxBytes: totals.tx,
        diskIoRates,
        totalDiskReadBytes: diskTotals.read_bytes,
        totalDiskWriteBytes: diskTotals.write_bytes,
        prevNetworkSample: {
          rxBytes: totals.rx,
          txBytes: totals.tx,
          sampledAt: snapshot.sampled_at,
        },
        prevDiskIoSample: {
          readBytes: diskTotals.read_bytes,
          writeBytes: diskTotals.write_bytes,
          sampledAt: snapshot.sampled_at,
        },
        history: [...state.history, historyPoint].slice(-HISTORY_LIMIT),
        activeSessionId: sessionId,
      }));
    } catch (err) {
      // Initial connect often races the shell — don't surface as a hard error.
      if (initial) {
        set({ loading: false, error: null, activeSessionId: sessionId });
        return;
      }
      set({
        loading: false,
        error: String(err),
      });
    } finally {
      lastHostStatsDurationMs = Math.max(0, Date.now() - startedAt);
      hostStatsInflight = false;
    }
  },
}));

subscribeWorkspacePanelWidth((width) => {
  if (useHostStatsStore.getState().width !== width) {
    useHostStatsStore.setState({ width });
  }
});
