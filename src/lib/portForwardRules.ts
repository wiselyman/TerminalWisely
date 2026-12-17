export type PortForwardKind = "local" | "remote" | "dynamic";

export type PortForwardRule = {
  id: string;
  name: string;
  remoteHost: string;
  remotePort: number;
  localPort: number;
  kind: PortForwardKind;
};

export const PORT_FORWARD_RULES_KEY = "portforward.rules.v1";
export const DEFAULT_REMOTE_HOST = "127.0.0.1";

export type RuleStorage = Pick<Storage, "getItem" | "setItem">;

const sessionRules = new Map<string, PortForwardRule[]>();

export function resetPortForwardSessionRules(): void {
  sessionRules.clear();
}

export function parsePort(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const port = Number(trimmed);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return port;
}

function storeKey(serverId: string, sessionId: string): { persist: boolean; key: string } {
  const server = serverId.trim();
  if (server) return { persist: true, key: server };
  return { persist: false, key: `session:${sessionId}` };
}

function parseKind(value: unknown): PortForwardKind {
  if (value === "remote" || value === "dynamic" || value === "local") return value;
  return "local";
}

function inRange(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

function sanitize(rules: unknown): PortForwardRule[] {
  if (!Array.isArray(rules)) return [];
  const kept: PortForwardRule[] = [];
  for (const rule of rules) {
    if (!rule || typeof rule !== "object") continue;
    const item = rule as Partial<PortForwardRule>;
    if (typeof item.id !== "string" || !item.id) continue;
    const kind = parseKind((item as { kind?: unknown }).kind);
    const localPort = Number(item.localPort);
    const remotePort = Number(item.remotePort);
    if (!inRange(localPort)) continue;
    if (kind !== "dynamic" && !inRange(remotePort)) continue;
    const remoteHost =
      typeof item.remoteHost === "string" && item.remoteHost.trim()
        ? item.remoteHost.trim()
        : DEFAULT_REMOTE_HOST;
    kept.push({
      id: item.id,
      name: typeof item.name === "string" ? item.name : "",
      remoteHost,
      remotePort: kind === "dynamic" && !inRange(remotePort) ? localPort : remotePort,
      localPort,
      kind,
    });
  }
  return kept;
}

function readSaved(storage: RuleStorage): Record<string, PortForwardRule[]> {
  const raw = storage.getItem(PORT_FORWARD_RULES_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const next: Record<string, PortForwardRule[]> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      next[key] = sanitize(entry);
    }
    return next;
  } catch {
    return {};
  }
}

export function loadPortForwardRules(
  storage: RuleStorage,
  serverId: string,
  sessionId: string,
): PortForwardRule[] {
  const bucket = storeKey(serverId, sessionId);
  if (!bucket.persist) return sanitize(sessionRules.get(bucket.key) ?? []);
  return readSaved(storage)[bucket.key] ?? [];
}

export function savePortForwardRules(
  storage: RuleStorage,
  serverId: string,
  sessionId: string,
  rules: PortForwardRule[],
): void {
  const bucket = storeKey(serverId, sessionId);
  const clean = sanitize(rules);
  if (!bucket.persist) {
    sessionRules.set(bucket.key, clean);
    return;
  }
  const saved = readSaved(storage);
  saved[bucket.key] = clean;
  storage.setItem(PORT_FORWARD_RULES_KEY, JSON.stringify(saved));
}
