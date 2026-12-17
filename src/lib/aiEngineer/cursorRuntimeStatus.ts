import type { AgentRuntimeKind, RuntimeProbeResult } from "./api";

export type ExternalRuntimeStatusKind =
  | "ready"
  | "ready_fake"
  | "install_needed"
  | "login_needed"
  | "not_ready"
  | "unknown";

/** Map probe payload → coarse UI status (no i18n). */
export function externalRuntimeStatusKind(
  probe: RuntimeProbeResult | null | undefined,
  expectedKind?: AgentRuntimeKind | string,
): ExternalRuntimeStatusKind {
  if (!probe) return "unknown";
  if (expectedKind && probe.kind !== expectedKind) return "unknown";
  if (probe.code === "probe_failed") return "unknown";
  if (probe.code === "probe_inconclusive") {
    return probe.installed ? "login_needed" : "unknown";
  }
  if (probe.code === "install_needed" || (!probe.installed && !probe.fake)) {
    return "install_needed";
  }
  if (
    probe.code === "login_needed" ||
    (probe.installed && probe.authenticated === false && !probe.fake)
  ) {
    return "login_needed";
  }
  if (probe.installed && (probe.authenticated || probe.fake)) {
    return probe.fake ? "ready_fake" : "ready";
  }
  return "not_ready";
}

export type RuntimeStatusTitleKey =
  | "aiEngineer.runtime.statusReady"
  | "aiEngineer.runtime.statusInstallNeeded"
  | "aiEngineer.runtime.statusLoginNeeded"
  | "aiEngineer.runtime.statusUnknown";

/** i18n key (namespace `tools`) for a coarse status. */
export function runtimeStatusTitleKey(status: ExternalRuntimeStatusKind): RuntimeStatusTitleKey {
  if (status === "ready" || status === "ready_fake") return "aiEngineer.runtime.statusReady";
  if (status === "install_needed") return "aiEngineer.runtime.statusInstallNeeded";
  if (status === "login_needed") return "aiEngineer.runtime.statusLoginNeeded";
  return "aiEngineer.runtime.statusUnknown";
}

/** A timed-out or failed probe must not replace a conclusive one. */
export function mergeRuntimeProbe(
  prev: RuntimeProbeResult | null | undefined,
  next: RuntimeProbeResult,
): RuntimeProbeResult {
  if (!prev) return next;
  const nextSoft =
    next.code === "probe_failed" || next.code === "probe_inconclusive";
  const prevSoft =
    prev.code === "probe_failed" || prev.code === "probe_inconclusive";
  if (nextSoft && !prevSoft) return prev;
  return next;
}

/** Run failed because the local CLI has no login — open the guided browser sign-in. */
export function shouldAutoStartRuntimeLogin(code: string | undefined | null): boolean {
  return code === "login_needed";
}

/** Installed CLIs can be the answering agent. A missing CLI cannot. */
export function canSelectExternalRuntime(
  status: ExternalRuntimeStatusKind,
): boolean {
  return status === "ready" || status === "ready_fake" || status === "login_needed";
}

/** @deprecated use externalRuntimeStatusKind */
export function cursorRuntimeStatusKind(
  probe: RuntimeProbeResult | null | undefined,
): ExternalRuntimeStatusKind {
  return externalRuntimeStatusKind(probe, "cursor");
}

export type CursorRuntimeStatusKind = ExternalRuntimeStatusKind;
