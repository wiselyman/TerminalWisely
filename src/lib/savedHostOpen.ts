/** Decide whether clicking a saved host should focus an in-flight connect or start a new one. */

export type SavedHostTabProbe = {
  id: string;
  server_id?: string | null;
  connectionStatus?: "connecting" | "ready" | string | null;
};

export type SavedHostOpenDecision =
  | { action: "focus"; tabId: string }
  | { action: "connect" };

function isConnectingTab(tab: SavedHostTabProbe): boolean {
  return (
    tab.connectionStatus === "connecting" || tab.id.startsWith("pending:")
  );
}

export function savedServerKey(saved: {
  username: string;
  host: string;
  port: number;
}): string {
  return `${saved.username}@${saved.host}:${saved.port}`;
}

/**
 * While a connect for this server is still in flight, re-clicks focus that tab.
 * Ready tabs for the same server do not block a new session (multi-terminal).
 */
export function decideSavedHostOpen(
  tabs: ReadonlyArray<SavedHostTabProbe>,
  serverKey: string,
): SavedHostOpenDecision {
  const key = serverKey.trim();
  if (!key) return { action: "connect" };
  const connecting = tabs.find(
    (tab) => (tab.server_id ?? "").trim() === key && isConnectingTab(tab),
  );
  if (connecting) return { action: "focus", tabId: connecting.id };
  return { action: "connect" };
}
