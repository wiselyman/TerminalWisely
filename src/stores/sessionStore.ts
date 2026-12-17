import { create } from "zustand";
import { unstable_batchedUpdates } from "react-dom";
import { invoke } from "@tauri-apps/api/core";
import i18n from "../i18n";
import { formatAppError } from "../lib/formatAppError";
import { formatConnectError } from "../lib/connectError";
import { uniqueTabTitle } from "../lib/tabTitle";
import { decideSavedHostOpen, savedServerKey } from "../lib/savedHostOpen";
import { createTransferId } from "../lib/transferId";
import { useToastStore } from "./toastStore";
import { focusManagedEntity, openManagedHome } from "./managedEntityStore";
import { useLocalFsStore } from "./localFsStore";
import {
  captureHostWorkspace,
  discardHostWorkspace,
  migrateHostWorkspace,
  parkBrowserOverlays,
  restoreHostWorkspace,
} from "./hostWorkspaceMemory";
import { isSessionAiSshLeased } from "../lib/aiEngineer/sshLeaseRuntime";
import { shouldAllowManualReconnectSsh } from "../lib/aiEngineer/sshLease";
import type {
  DeviceRecord,
  SavedConnection,
  SendToRequest,
  SessionInfo,
  SshConnectRequest,
  SshConnectResult,
  TabSession,
  TransferProgressPayload,
} from "../types";

const PENDING_PREFIX = "pending:";
const cancelledConnects = new Set<string>();
/** In-flight connectSaved promises keyed by saved connection id (burst-click dedupe). */
const savedConnectInflight = new Map<string, Promise<string | null>>();
/** Just-opened session for a saved id — swallows double-clicks after a fast connect. */
const recentSavedConnectFocus = new Map<string, { tabId: string; at: number }>();
const SAVED_CONNECT_BURST_MS = 750;

function createPendingId(): string {
  return `${PENDING_PREFIX}${crypto.randomUUID()}`;
}

function isPendingId(id: string): boolean {
  return id.startsWith(PENDING_PREFIX);
}

function tabIsConnecting(tab: TabSession): boolean {
  return tab.connectionStatus === "connecting" || isPendingId(tab.id);
}

function sshTabTitle(request: SshConnectRequest): string {
  const custom = request.session_title?.trim();
  if (custom) return custom;
  return `${request.username}@${request.host}`;
}

async function discardSessionIfCancelled(
  pendingId: string,
  sessionId: string,
): Promise<boolean> {
  if (!cancelledConnects.has(pendingId)) return false;
  cancelledConnects.delete(pendingId);
  try {
    await invoke("close_session", { sessionId });
  } catch {
    // Session may not exist yet; ignore cleanup errors.
  }
  return true;
}

interface SessionState {
  tabs: TabSession[];
  activeTabId: string | null;
  savedConnections: SavedConnection[];
  savedConnectionsLoaded: boolean;
  deviceHistory: DeviceRecord[];
  activeTransfers: Record<string, TransferProgressPayload>;
  statusMessage: string | null;
  disconnectedSessionIds: Set<string>;
  sendTo: SendToRequest | null;
  pendingSudoTransfers: Record<
    string,
    {
      fromSessionId: string;
      remotePath: string;
      toSessionId: string;
      remoteDir?: string | null;
    }
  >;
  openSendTo: (request: SendToRequest) => void;
  closeSendTo: () => void;
  transferRemote: (
    toSessionId: string,
    remoteDir?: string | null,
  ) => Promise<void>;
  startRemoteTransfer: (
    fromSessionId: string,
    remotePath: string,
    toSessionId: string,
    sudoPassword?: string,
    remoteDir?: string | null,
  ) => Promise<void>;
  takePendingSudoTransfer: (
    transferId: string,
  ) => {
    fromSessionId: string;
    remotePath: string;
    toSessionId: string;
    remoteDir?: string | null;
  } | null;
  clearPendingSudoTransfer: (transferId: string) => void;
  addTab: (info: SessionInfo) => void;
  addConnectingTab: (info: SessionInfo) => void;
  promoteConnectingTab: (pendingId: string, session: SessionInfo) => void;
  removeConnectingTab: (pendingId: string) => void;
  closeTab: (id: string) => Promise<void>;
  closeOtherTabs: (id: string) => Promise<void>;
  closeTabsToLeft: (id: string) => Promise<void>;
  closeTabsToRight: (id: string) => Promise<void>;
  setActiveTab: (id: string) => void;
  activateHome: () => void;
  reorderTabs: (
    dragId: string,
    targetId: string,
    position: "before" | "after",
  ) => void;
  updateSessionMetadata: (
    sessionId: string,
    patch: {
      os_id?: string | null;
      os_name?: string | null;
      remote_home?: string | null;
    },
  ) => void;
  loadSavedConnections: () => Promise<void>;
  loadDeviceHistory: () => Promise<void>;
  saveConnection: (
    name: string,
    request: SshConnectRequest,
    rememberPassword: boolean,
    osId?: string | null,
    osName?: string | null,
  ) => Promise<SavedConnection>;
  updateSavedConnection: (
    id: string,
    name: string,
    request: SshConnectRequest,
    rememberPassword: boolean,
  ) => Promise<void>;
  deleteSavedConnection: (id: string) => Promise<void>;
  reorderSavedConnections: (ids: string[]) => Promise<void>;
  removeDeviceHistory: (id: string) => Promise<void>;
  createSshSession: (
    request: SshConnectRequest,
    cols: number,
    rows: number,
  ) => Promise<SshConnectResult>;
  connectSaved: (
    savedId: string,
    password: string | null,
    rememberPassword: boolean,
    cols: number,
    rows: number,
  ) => Promise<string | null>;
  connectDevice: (
    device: DeviceRecord,
    password: string | null,
    cols: number,
    rows: number,
  ) => Promise<void>;
  upsertTransfer: (progress: TransferProgressPayload) => void;
  removeTransfer: (transferId: string) => void;
  cancelTransfer: (transferId: string) => Promise<void>;
  setStatusMessage: (message: string | null) => void;
  setSessionDisconnected: (sessionId: string) => void;
  clearSessionDisconnected: (sessionId: string) => void;
  reconnectSession: (
    sessionId: string,
    cols: number,
    rows: number,
    options?: { silent?: boolean },
  ) => Promise<boolean>;
  /** Restore FE tabs from Rust sessions still alive after webview reload. */
  hydrateFromBackend: () => Promise<void>;
}

function mergeSessionOs(
  session: SessionInfo,
  result: Pick<SshConnectResult, "os_id" | "os_name">,
): SessionInfo {
  return {
    ...session,
    os_id: session.os_id ?? result.os_id ?? null,
    os_name: session.os_name ?? result.os_name ?? null,
  };
}

function notifyConnectError(err: unknown): never {
  useToastStore.getState().pushToast(formatConnectError(err), false);
  throw err;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  tabs: [],
  activeTabId: null,
  savedConnections: [],
  savedConnectionsLoaded: false,
  deviceHistory: [],
  activeTransfers: {},
  statusMessage: null,
  disconnectedSessionIds: new Set<string>(),
  sendTo: null,
  pendingSudoTransfers: {},

  takePendingSudoTransfer: (transferId) => {
    const entry = get().pendingSudoTransfers[transferId];
    if (!entry) return null;
    const { [transferId]: _, ...rest } = get().pendingSudoTransfers;
    set({ pendingSudoTransfers: rest });
    return entry;
  },

  clearPendingSudoTransfer: (transferId) => {
    const { [transferId]: _, ...rest } = get().pendingSudoTransfers;
    set({ pendingSudoTransfers: rest });
  },

  addTab: (info) => {
    const prev = get().activeTabId;
    unstable_batchedUpdates(() => {
      if (prev && prev !== info.id) {
        captureHostWorkspace(prev);
      }
      set((state) => ({
        tabs: [
          ...state.tabs.map((tab) => ({ ...tab, active: false })),
          { ...info, active: true, connectionStatus: "ready" as const },
        ],
        activeTabId: info.id,
      }));
      restoreHostWorkspace(info.id, {
        serverId: info.server_id,
        label: info.title,
      });
    });
  },

  addConnectingTab: (info) => {
    const prev = get().activeTabId;
    unstable_batchedUpdates(() => {
      if (prev && prev !== info.id) {
        captureHostWorkspace(prev);
      }
      set((state) => {
        const title = uniqueTabTitle(info.title, state.tabs, info.id);
        return {
          tabs: [
            ...state.tabs.map((tab) => ({ ...tab, active: false })),
            {
              ...info,
              title,
              active: true,
              connectionStatus: "connecting" as const,
            },
          ],
          activeTabId: info.id,
        };
      });
      // Pending tab has no shell yet — soft-hide previous host panels.
      restoreHostWorkspace(info.id);
    });
  },

  promoteConnectingTab: (pendingId, session) => {
    migrateHostWorkspace(pendingId, session.id);
    set((state) => {
      const tabs = state.tabs.map((tab) => {
        if (tab.id !== pendingId) return tab;
        return {
          ...session,
          title: tab.title,
          active: tab.active,
          connectionStatus: "ready" as const,
        };
      });
      return {
        tabs,
        activeTabId:
          state.activeTabId === pendingId ? session.id : state.activeTabId,
      };
    });
  },

  removeConnectingTab: (pendingId) => {
    set((state) => {
      const tabs = state.tabs.filter((tab) => tab.id !== pendingId);
      const activeTabId =
        state.activeTabId === pendingId
          ? tabs.length > 0
            ? tabs[tabs.length - 1].id
            : null
          : state.activeTabId;
      return {
        tabs: tabs.map((tab) => ({ ...tab, active: tab.id === activeTabId })),
        activeTabId,
      };
    });
  },

  closeTab: async (id) => {
    const tab = get().tabs.find((item) => item.id === id);
    if (tab && tabIsConnecting(tab)) {
      cancelledConnects.add(id);
      get().removeConnectingTab(id);
      return;
    }

    try {
      const { useBrowserStore } = await import("./browserStore");
      if (useBrowserStore.getState().sessionId === id) {
        await useBrowserStore.getState().close();
      } else {
        await invoke("browser_shutdown", { request: { session_id: id } }).catch(
          () => undefined,
        );
      }
      useBrowserStore.getState().discardSessionBucket(id);
    } catch {
      // ignore
    }
    discardHostWorkspace(id);

    try {
      await invoke("close_session", { sessionId: id });
    } catch {
      // Still drop the local tab if the host session is already gone.
    }
    set((state) => {
      const tabs = state.tabs.filter((tab) => tab.id !== id);
      const activeTabId =
        state.activeTabId === id
          ? tabs.length > 0
            ? tabs[tabs.length - 1].id
            : null
          : state.activeTabId;
      const disconnectedSessionIds = new Set(state.disconnectedSessionIds);
      disconnectedSessionIds.delete(id);
      return {
        tabs: tabs.map((tab) => ({ ...tab, active: tab.id === activeTabId })),
        activeTabId,
        disconnectedSessionIds,
      };
    });
  },

  closeOtherTabs: async (id) => {
    const ids = get()
      .tabs.filter((tab) => tab.id !== id)
      .map((tab) => tab.id);
    for (const tabId of ids) {
      await get().closeTab(tabId);
    }
  },

  closeTabsToLeft: async (id) => {
    const tabs = get().tabs;
    const index = tabs.findIndex((tab) => tab.id === id);
    if (index <= 0) return;
    const ids = tabs.slice(0, index).map((tab) => tab.id);
    for (const tabId of ids) {
      await get().closeTab(tabId);
    }
  },

  closeTabsToRight: async (id) => {
    const tabs = get().tabs;
    const index = tabs.findIndex((tab) => tab.id === id);
    if (index < 0 || index >= tabs.length - 1) return;
    const ids = tabs.slice(index + 1).map((tab) => tab.id);
    for (const tabId of ids) {
      await get().closeTab(tabId);
    }
  },

  setActiveTab: (id) => {
    const prev = get().activeTabId;
    if (prev === id) {
      set((state) => ({
        activeTabId: id,
        tabs: state.tabs.map((tab) => ({ ...tab, active: tab.id === id })),
      }));
      return;
    }
    // Tab + AI/desktop restore must paint together — a split update flashes the
    // wrong host's chat (or a blank panel) for one frame.
    unstable_batchedUpdates(() => {
      if (prev) {
        captureHostWorkspace(prev);
      }
      set((state) => ({
        activeTabId: id,
        tabs: state.tabs.map((tab) => ({ ...tab, active: tab.id === id })),
      }));
      if (id) {
        const tab = get().tabs.find((t) => t.id === id);
        restoreHostWorkspace(id, {
          serverId: tab?.server_id,
          label: tab?.title,
        });
      }
      // Keep Host FS browse state in lockstep with the tab (not wait for paint).
      const fs = useLocalFsStore.getState();
      if (fs.open && fs.sessionId !== id) {
        fs.activateSession(id);
      }
      const tab = get().tabs.find((t) => t.id === id);
      if (tab) {
        focusManagedEntity({
          kind: "server",
          id: tab.server_id || tab.id,
          label: tab.title,
          sessionId: tab.id,
          serverId: tab.server_id,
        });
      }
    });
  },

  activateHome: () => {
    const prev = get().activeTabId;
    if (prev) {
      captureHostWorkspace(prev);
      // Native WKWebView sits above the DOM — hide it before Home paints.
      parkBrowserOverlays();
    }
    openManagedHome();
    set((state) => ({
      activeTabId: null,
      tabs: state.tabs.map((tab) => ({ ...tab, active: false })),
    }));
  },

  reorderTabs: (dragId, targetId, position) => {
    set((state) => {
      const tabs = [...state.tabs];
      const fromIndex = tabs.findIndex((tab) => tab.id === dragId);
      const targetIndex = tabs.findIndex((tab) => tab.id === targetId);
      if (fromIndex < 0 || targetIndex < 0 || fromIndex === targetIndex) {
        return state;
      }

      const [moved] = tabs.splice(fromIndex, 1);
      let insertIndex = targetIndex;
      if (fromIndex < targetIndex) {
        insertIndex -= 1;
      }
      if (position === "after") {
        insertIndex += 1;
      }
      tabs.splice(insertIndex, 0, moved);
      return { tabs };
    });
  },

  updateSessionMetadata: (sessionId, patch) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => {
        if (tab.id !== sessionId) return tab;
        return {
          ...tab,
          os_id: patch.os_id ?? tab.os_id,
          os_name: patch.os_name ?? tab.os_name,
          remote_home: patch.remote_home ?? tab.remote_home,
        };
      }),
    }));
  },

  loadSavedConnections: async () => {
    const saved = await invoke<SavedConnection[]>("get_saved_connections");
    set({ savedConnections: saved, savedConnectionsLoaded: true });
  },

  loadDeviceHistory: async () => {
    const devices = await invoke<DeviceRecord[]>("get_device_history");
    set({ deviceHistory: devices });
  },

  saveConnection: async (name, request, rememberPassword, osId, osName) => {
    const saved = await invoke<SavedConnection>("save_connection", {
      name,
      request,
      rememberPassword,
      osId: osId ?? null,
      osName: osName ?? null,
    });
    await get().loadSavedConnections();
    return saved;
  },

  updateSavedConnection: async (id, name, request, rememberPassword) => {
    await invoke("update_saved_connection", {
      id,
      name,
      request,
      rememberPassword,
    });
    await get().loadSavedConnections();
  },

  deleteSavedConnection: async (id) => {
    await invoke("delete_saved_connection", { id });
    await get().loadSavedConnections();
  },

  reorderSavedConnections: async (ids) => {
    const byId = new Map(get().savedConnections.map((item) => [item.id, item]));
    const reordered = [
      ...ids.map((id) => byId.get(id)).filter((item): item is SavedConnection => item != null),
      ...get().savedConnections.filter((item) => !ids.includes(item.id)),
    ];
    set({ savedConnections: reordered });
    await invoke("reorder_saved_connections", { ids });
  },

  removeDeviceHistory: async (id) => {
    await invoke("remove_device_history", { id });
    await get().loadDeviceHistory();
  },

  createSshSession: async (request, cols, rows) => {
    const pendingId = createPendingId();
    get().addConnectingTab({
      id: pendingId,
      title: sshTabTitle(request),
      kind: "ssh",
    });

    try {
      const result = await invoke<SshConnectResult>("create_ssh_session", {
        request,
        cols,
        rows,
      });
      const session = mergeSessionOs(result.session, result);
      if (await discardSessionIfCancelled(pendingId, session.id)) return result;
      get().promoteConnectingTab(pendingId, session);
      await get().loadDeviceHistory();
      return result;
    } catch (err) {
      get().removeConnectingTab(pendingId);
      notifyConnectError(err);
    }
  },

  connectSaved: async (savedId, password, rememberPassword, cols, rows) => {
    const existing = savedConnectInflight.get(savedId);
    if (existing) return existing;

    const recent = recentSavedConnectFocus.get(savedId);
    if (recent && Date.now() - recent.at < SAVED_CONNECT_BURST_MS) {
      const stillOpen = get().tabs.some((tab) => tab.id === recent.tabId);
      if (stillOpen) {
        get().setActiveTab(recent.tabId);
        return recent.tabId;
      }
    }

    const run = (async (): Promise<string | null> => {
      const saved = get().savedConnections.find((item) => item.id === savedId);
      const serverId = saved ? savedServerKey(saved) : null;
      if (serverId) {
        const decision = decideSavedHostOpen(get().tabs, serverId);
        if (decision.action === "focus") {
          get().setActiveTab(decision.tabId);
          return decision.tabId;
        }
      }

      const pendingId = createPendingId();
      get().addConnectingTab({
        id: pendingId,
        title:
          saved?.name ?? (saved ? `${saved.username}@${saved.host}` : "SSH"),
        kind: "ssh",
        // Enables decideSavedHostOpen to focus this tab on a burst re-click.
        server_id: serverId,
        os_id: saved?.os_id ?? null,
        os_name: saved?.os_name ?? null,
      });

      try {
        const result = await invoke<SshConnectResult>("connect_saved", {
          savedId,
          password,
          rememberPassword,
          cols,
          rows,
        });
        const session = mergeSessionOs(result.session, result);
        if (await discardSessionIfCancelled(pendingId, session.id)) return null;
        get().promoteConnectingTab(pendingId, session);
        recentSavedConnectFocus.set(savedId, {
          tabId: session.id,
          at: Date.now(),
        });
        await get().loadSavedConnections();
        await get().loadDeviceHistory();
        return session.id;
      } catch (err) {
        get().removeConnectingTab(pendingId);
        notifyConnectError(err);
        return null;
      }
    })();

    savedConnectInflight.set(savedId, run);
    try {
      return await run;
    } finally {
      if (savedConnectInflight.get(savedId) === run) {
        savedConnectInflight.delete(savedId);
      }
    }
  },

  connectDevice: async (device, password, cols, rows) => {
    const pendingId = createPendingId();
    get().addConnectingTab({
      id: pendingId,
      title: `${device.username}@${device.host}`,
      kind: "ssh",
    });

    try {
      const result = await invoke<SshConnectResult>("connect_device", {
        device,
        password,
        cols,
        rows,
      });
      const session = mergeSessionOs(result.session, result);
      if (await discardSessionIfCancelled(pendingId, session.id)) return;
      get().promoteConnectingTab(pendingId, session);
      await get().loadDeviceHistory();
    } catch (err) {
      get().removeConnectingTab(pendingId);
      notifyConnectError(err);
    }
  },

  upsertTransfer: (progress) =>
    set((state) => ({
      activeTransfers: {
        ...state.activeTransfers,
        [progress.transfer_id]: progress,
      },
    })),

  removeTransfer: (transferId) =>
    set((state) => {
      if (!(transferId in state.activeTransfers)) return state;
      const next = { ...state.activeTransfers };
      delete next[transferId];
      return { activeTransfers: next };
    }),

  cancelTransfer: async (transferId) => {
    try {
      const cancelled = await invoke<boolean>("cancel_transfer", {
        transferId,
      });
      if (!cancelled) {
        useToastStore
          .getState()
          .pushToast(i18n.t("errors:noTransferToCancel"), false);
        return;
      }
      get().removeTransfer(transferId);
    } catch (err) {
      useToastStore.getState().pushToast(formatAppError(err), false);
    }
  },

  setStatusMessage: (message) => set({ statusMessage: message }),

  setSessionDisconnected: (sessionId) => {
    void (async () => {
      try {
        const { useBrowserStore } = await import("./browserStore");
        if (useBrowserStore.getState().sessionId === sessionId) {
          await useBrowserStore.getState().close();
        } else {
          await invoke("browser_shutdown", {
            request: { session_id: sessionId },
          }).catch(() => undefined);
        }
      } catch {
        // ignore
      }
    })();
    set((state) => {
      if (state.disconnectedSessionIds.has(sessionId)) return state;
      const disconnectedSessionIds = new Set(state.disconnectedSessionIds);
      disconnectedSessionIds.add(sessionId);
      return { disconnectedSessionIds };
    });
  },

  clearSessionDisconnected: (sessionId) =>
    set((state) => {
      if (!state.disconnectedSessionIds.has(sessionId)) return state;
      const disconnectedSessionIds = new Set(state.disconnectedSessionIds);
      disconnectedSessionIds.delete(sessionId);
      return { disconnectedSessionIds };
    }),

  reconnectSession: async (sessionId, cols, rows, options) => {
    if (!shouldAllowManualReconnectSsh(isSessionAiSshLeased(sessionId))) {
      if (!options?.silent) {
        useToastStore
          .getState()
          .pushToast(i18n.t("tools:sshLease.blockedReconnect"), false);
      }
      return false;
    }
    try {
      await invoke("reconnect_ssh_session", { sessionId, cols, rows });
      get().clearSessionDisconnected(sessionId);
      return true;
    } catch (err) {
      if (!options?.silent) {
        useToastStore.getState().pushToast(formatConnectError(err), false);
      }
      return false;
    }
  },

  hydrateFromBackend: async () => {
    try {
      const sessions = await invoke<SessionInfo[]>("list_sessions");
      if (!sessions.length) return;
      set((state) => {
        const existing = new Set(state.tabs.map((tab) => tab.id));
        const missing = sessions.filter((session) => !existing.has(session.id));
        if (missing.length === 0) return state;

        const restored: TabSession[] = missing.map((session) => ({
          ...session,
          active: false,
          connectionStatus: "ready" as const,
        }));

        // Webview reload wiped FE tabs but Rust sessions survived.
        if (state.tabs.length === 0) {
          const activeTabId = restored[restored.length - 1]?.id ?? null;
          return {
            tabs: restored.map((tab) => ({
              ...tab,
              active: tab.id === activeTabId,
            })),
            activeTabId,
          };
        }

        return { tabs: [...state.tabs, ...restored] };
      });
    } catch {
      // Backend unavailable during early boot — ignore.
    }
  },

  openSendTo: (request) => set({ sendTo: request }),
  closeSendTo: () => set({ sendTo: null }),

  transferRemote: async (toSessionId, remoteDir) => {
    const sendTo = get().sendTo;
    if (!sendTo) return;
    const paths =
      sendTo.remotePaths && sendTo.remotePaths.length > 0
        ? sendTo.remotePaths
        : [sendTo.remotePath];
    const fromSessionId = sendTo.fromSessionId;
    set({ sendTo: null });
    let firstError: unknown = null;
    for (const remotePath of paths) {
      try {
        await get().startRemoteTransfer(
          fromSessionId,
          remotePath,
          toSessionId,
          undefined,
          remoteDir ?? null,
        );
      } catch (err) {
        firstError = firstError ?? err;
      }
    }
    if (firstError) throw firstError;
  },

  startRemoteTransfer: async (
    fromSessionId,
    remotePath,
    toSessionId,
    sudoPassword,
    remoteDir,
  ) => {
    if (fromSessionId === toSessionId) {
      useToastStore
        .getState()
        .pushToast(i18n.t("shell:toastCannotSendSameSession"), false);
      return;
    }

    const targetTab = get().tabs.find((tab) => tab.id === toSessionId);
    useToastStore
      .getState()
      .pushToast(
        targetTab
          ? i18n.t("shell:toastSendingTo", { title: targetTab.title })
          : i18n.t("shell:toastSending"),
        true,
      );

    const transferId = createTransferId();
    const downloadName =
      remotePath.split("/").pop() || remotePath.split("\\").pop() || remotePath;
    get().upsertTransfer({
      transfer_id: transferId,
      session_id: toSessionId,
      filename: downloadName,
      transferred: 0,
      total: 0,
      direction: "send",
    });

    if (!sudoPassword) {
      set((state) => ({
        pendingSudoTransfers: {
          ...state.pendingSudoTransfers,
          [transferId]: {
            fromSessionId,
            remotePath,
            toSessionId,
            remoteDir: remoteDir ?? null,
          },
        },
      }));
    }

    try {
      await invoke("transfer_remote_file", {
        request: {
          from_session_id: fromSessionId,
          remote_path: remotePath,
          to_session_id: toSessionId,
          remote_dir: remoteDir?.trim() || null,
          transfer_id: transferId,
          sudo_password: sudoPassword ?? null,
        },
      });
    } catch (err) {
      get().clearPendingSudoTransfer(transferId);
      get().removeTransfer(transferId);
      throw err;
    }
  },
}));
