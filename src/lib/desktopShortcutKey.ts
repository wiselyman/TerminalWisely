import type { DesktopTarget } from "./desktopTarget";
import { useSessionStore } from "../stores/sessionStore";

type HostTab = { id: string; server_id?: string | null };

/**
 * Where a desktop keeps its folder shortcuts. An SSH session id is minted per connection,
 * so it cannot be the key: the host identity (`user@host:port`) outlives reconnects and restarts.
 * Sessions without a host identity fall back to the session itself.
 */
export function desktopShortcutKey(target: DesktopTarget, tabs: ReadonlyArray<HostTab>): string {
  if (target.kind === "local") return "local";
  const serverId = tabs.find((tab) => tab.id === target.sessionId)?.server_id?.trim();
  return serverId ? `ssh:${serverId}` : `ssh:${target.sessionId}`;
}

/** Reactive key for render paths. */
export function useDesktopShortcutKey(target: DesktopTarget | null | undefined): string | null {
  return useSessionStore((state) => (target ? desktopShortcutKey(target, state.tabs) : null));
}

/** Key for event handlers that run outside render. */
export function currentDesktopShortcutKey(target: DesktopTarget): string {
  return desktopShortcutKey(target, useSessionStore.getState().tabs);
}
