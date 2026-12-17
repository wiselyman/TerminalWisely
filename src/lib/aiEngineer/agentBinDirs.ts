import type { RuntimeProbeResult } from "./api";
import { externalRuntimeStatusKind, type ExternalRuntimeStatusKind } from "./cursorRuntimeStatus";

/** Local agent CLIs the user may point at an install directory. */
export const AGENT_KINDS = ["cursor", "codex", "claude"] as const;
export type LocalAgentKind = (typeof AGENT_KINDS)[number];

export type AgentBinDirs = Partial<Record<string, string>>;

/** Set (trimmed) or clear (null / blank) one agent's directory. Returns a new map. */
export function withAgentBinDir(
  dirs: AgentBinDirs | undefined,
  kind: LocalAgentKind,
  dir: string | null,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(dirs ?? {})) {
    if (key !== kind && typeof value === "string" && value.trim()) next[key] = value;
  }
  const trimmed = dir?.trim();
  if (trimmed) next[kind] = trimmed;
  return next;
}

export interface AgentRowView {
  status: ExternalRuntimeStatusKind;
  /** No conclusive probe for this agent yet. */
  checking: boolean;
  binary: string;
  dir: string;
}

export function describeAgentRow(
  kind: LocalAgentKind,
  probe: RuntimeProbeResult | null | undefined,
  dirs: AgentBinDirs | undefined,
): AgentRowView {
  const mine = probe && probe.kind === kind ? probe : null;
  const status = externalRuntimeStatusKind(mine, kind);
  return {
    status,
    checking: mine == null,
    binary: mine?.binary ?? "",
    dir: dirs?.[kind] ?? "",
  };
}
