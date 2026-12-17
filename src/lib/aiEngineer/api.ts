import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../isTauri";
import {
  e2eSidecarToken,
  e2eSidecarUrl,
  isE2eBrowserMode,
} from "../e2eRuntime";
import type { AgentRuntimeKind } from "./agentRuntime";
import { normalizeAgentRuntime } from "./agentRuntime";

export type { AgentRuntimeKind } from "./agentRuntime";
export { normalizeAgentRuntime, toolAgentSource } from "./agentRuntime";

export interface SidecarInfo {
  base_url: string;
  token: string;
  pid: number;
}

export interface AiModelProfile {
  id: string;
  name: string;
  provider: string;
  model: string;
  ollama_base_url: string;
  base_url: string;
  has_api_key: boolean;
  api_key?: string;
}

export interface AiSettingsView {
  active_profile_id: string;
  profiles: AiModelProfile[];
  security_mode?: string;
  /** Composer agent: builtin | cursor | codex | claude — persisted with model pick. */
  agent_runtime?: string;
  /** Optional install directory per local agent CLI (cursor | codex | claude). */
  agent_bin_dirs?: Record<string, string>;
}

export interface AiSettingsUpdate {
  active_profile_id?: string;
  profiles?: AiModelProfile[];
  security_mode?: string;
  agent_runtime?: string;
  agent_bin_dirs?: Record<string, string>;
}

export interface RuntimeProbeResult {
  kind: string;
  installed: boolean;
  authenticated: boolean;
  detail: string;
  fake: boolean;
  binary?: string;
  install_url?: string;
  login_hint?: string;
  code?: string;
}


const E2E_DEFAULT_SETTINGS: AiSettingsView = {
  active_profile_id: "e2e-default",
  agent_runtime: "builtin",
  profiles: [
    {
      id: "e2e-default",
      name: "E2E Ollama",
      provider: "ollama",
      model: "qwen-test",
      ollama_base_url: "http://127.0.0.1:11434",
      base_url: "",
      has_api_key: false,
    },
    {
      id: "e2e-alt",
      name: "E2E Alt",
      provider: "ollama",
      model: "alt-test",
      ollama_base_url: "http://127.0.0.1:11434",
      base_url: "",
      has_api_key: false,
    },
  ],
  security_mode: "safe",
};

let e2eSettingsCache: AiSettingsView = {
  ...E2E_DEFAULT_SETTINGS,
  profiles: [...E2E_DEFAULT_SETTINGS.profiles],
};

export async function ensureSidecar(): Promise<SidecarInfo> {
  if (isE2eBrowserMode()) {
    return {
      base_url: e2eSidecarUrl(),
      token: e2eSidecarToken(),
      pid: 0,
    };
  }
  return invoke<SidecarInfo>("ensure_ai_sidecar");
}

export async function getAiSettings(): Promise<AiSettingsView> {
  if (isE2eBrowserMode()) return e2eSettingsCache;
  return invoke<AiSettingsView>("get_ai_settings");
}

export async function saveAiSettings(
  update: AiSettingsUpdate,
): Promise<AiSettingsView> {
  if (isE2eBrowserMode()) {
    const next: AiSettingsView = {
      ...e2eSettingsCache,
      ...(update.active_profile_id != null
        ? { active_profile_id: update.active_profile_id }
        : {}),
      ...(update.security_mode != null
        ? { security_mode: update.security_mode }
        : {}),
      ...(update.agent_runtime != null
        ? { agent_runtime: normalizeAgentRuntime(update.agent_runtime) }
        : {}),
      ...(update.agent_bin_dirs != null ? { agent_bin_dirs: update.agent_bin_dirs } : {}),
      profiles: update.profiles ?? e2eSettingsCache.profiles,
    };
    e2eSettingsCache = next;
    return e2eSettingsCache;
  }
  return invoke<AiSettingsView>("save_ai_settings", { update });
}

export async function probeRuntime(
  sidecar: SidecarInfo,
  kind: AgentRuntimeKind,
  /** Install dir to try first. "" = ignore the saved one; omit = use the saved one. */
  dir?: string,
): Promise<RuntimeProbeResult> {
  const q = new URLSearchParams({ kind });
  if (dir !== undefined) q.set("dir", dir);
  const res = await sidecarFetch(sidecar, `/v1/runtime/probe?${q}`);
  if (!res.ok) throw new Error(`Runtime probe failed (${res.status})`);
  return res.json() as Promise<RuntimeProbeResult>;
}

export type RuntimeLoginPhase =
  | "idle"
  | "starting"
  | "waiting_browser"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface RuntimeLoginResult {
  kind: string;
  phase: RuntimeLoginPhase | string;
  url: string;
  detail: string;
  exit_code?: number | null;
  /** False when the sidecar already opened the system browser. */
  open_browser?: boolean;
}

export async function startRuntimeLogin(
  sidecar: SidecarInfo,
  kind: AgentRuntimeKind,
): Promise<RuntimeLoginResult> {
  const res = await sidecarFetch(sidecar, "/v1/runtime/login", {
    method: "POST",
    body: JSON.stringify({ kind }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(body || `Runtime login failed (${res.status})`);
  }
  return res.json() as Promise<RuntimeLoginResult>;
}

export async function getRuntimeLoginStatus(
  sidecar: SidecarInfo,
  kind: AgentRuntimeKind,
): Promise<RuntimeLoginResult> {
  const q = new URLSearchParams({ kind });
  const res = await sidecarFetch(sidecar, `/v1/runtime/login/status?${q}`);
  if (!res.ok) throw new Error(`Runtime login status failed (${res.status})`);
  return res.json() as Promise<RuntimeLoginResult>;
}

export async function cancelRuntimeLogin(
  sidecar: SidecarInfo,
  kind: AgentRuntimeKind,
): Promise<RuntimeLoginResult> {
  const res = await sidecarFetch(sidecar, "/v1/runtime/login/cancel", {
    method: "POST",
    body: JSON.stringify({ kind }),
  });
  if (!res.ok) throw new Error(`Runtime login cancel failed (${res.status})`);
  return res.json() as Promise<RuntimeLoginResult>;
}

export interface AiListModelsRequest {
  provider: string;
  base_url?: string;
  ollama_base_url?: string;
  profile_id?: string | null;
  api_key?: string | null;
  configured_model?: string | null;
}

export interface AiListModelsResponse {
  models: string[];
  error?: string | null;
  resolved_model?: string | null;
  auto_corrected?: boolean;
}

export async function listAiModels(
  request: AiListModelsRequest,
): Promise<AiListModelsResponse> {
  return invoke<AiListModelsResponse>("ai_list_models", { request });
}

type SidecarHttpResult = {
  status: number;
  body: string;
  content_type: string;
};

/** All sidecar HTTP goes through Rust in Tauri (WKWebView fetch is unreliable). */
export async function sidecarFetch(
  info: SidecarInfo,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  if (isE2eBrowserMode()) {
    if (init?.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    const url = `${info.base_url.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${info.token}`);
    if (init?.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return fetch(url, { ...init, headers });
  }
  if (isTauriRuntime()) {
    if (init?.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    const method = (init?.method ?? "GET").toUpperCase();
    const body =
      typeof init?.body === "string"
        ? init.body
        : init?.body != null
          ? String(init.body)
          : null;
    const result = await invoke<SidecarHttpResult>("ai_sidecar_request", {
      request: {
        method,
        path,
        body,
        timeout_ms: path.includes("/v1/runtime/probe")
          ? 15_000
          : path.includes("/v1/runtime/login")
            ? 25_000
            : 60_000,
      },
    });
    return new Response(result.body, {
      status: result.status || 502,
      headers: { "Content-Type": result.content_type || "application/json" },
    });
  }
  throw new Error("AI sidecar requires Tauri runtime");
}

export async function aiLocalExec(opts: {
  command: string;
  callId?: string;
  leaseId?: string;
  requiresLease?: boolean;
  timeoutSeconds?: number;
}): Promise<{
  command: string;
  stdout: string;
  stderr: string;
  exit_code: number;
  timed_out: boolean;
  session_id: string;
}> {
  return invoke("ai_local_exec", {
    request: {
      command: opts.command,
      call_id: opts.callId ?? null,
      lease_id: opts.leaseId ?? null,
      requires_lease: opts.requiresLease ?? false,
      timeout_seconds: opts.timeoutSeconds ?? null,
    },
  });
}

export async function aiTerminalExec(opts: {
  sessionId: string;
  command: string;
  callId?: string;
  sudo?: boolean;
  sudoPassword?: string;
  leaseId?: string;
  requiresLease?: boolean;
}): Promise<{
  command: string;
  stdout: string;
  stderr: string;
  exit_code: number;
  timed_out: boolean;
  session_id: string;
}> {
  return invoke("ai_terminal_exec", {
    request: {
      session_id: opts.sessionId,
      command: opts.command,
      call_id: opts.callId ?? null,
      sudo: opts.sudo ?? false,
      sudo_password: opts.sudoPassword ?? null,
      lease_id: opts.leaseId ?? null,
      requires_lease: opts.requiresLease ?? false,
    },
  });
}

export async function aiRegisterPrivilegeLease(opts: {
  leaseId: string;
  sessionId: string;
  command: string;
  expiresAtEpochS: number;
  maxExecutions?: number;
}): Promise<{ ok: boolean; lease_id: string }> {
  return invoke("ai_register_privilege_lease", {
    request: {
      lease_id: opts.leaseId,
      session_id: opts.sessionId,
      command: opts.command,
      expires_at_epoch_s: opts.expiresAtEpochS,
      max_executions: opts.maxExecutions ?? 1,
    },
  });
}

export interface TraceSpanRow {
  id: string;
  kind: string;
  name: string;
  duration_ms?: number | null;
  started_at?: number;
  ended_at?: number | null;
  finish_reason?: string;
  budget_hit?: boolean;
  structural_trunc?: boolean;
  max_tokens?: number;
  visible_chars?: number;
}

export async function fetchRunTrace(
  sidecar: SidecarInfo,
  sessionId: string,
  runId: string,
): Promise<{ spans: TraceSpanRow[] }> {
  const res = await sidecarFetch(
    sidecar,
    `/v1/runs/${encodeURIComponent(runId)}/trace?session_id=${encodeURIComponent(sessionId)}`,
  );
  if (!res.ok) throw new Error(`Trace fetch failed (${res.status})`);
  return res.json() as Promise<{ spans: TraceSpanRow[] }>;
}

export interface RunTranscriptMessage {
  role?: string;
  content?: string | unknown;
  tool_calls?: unknown;
}

export async function fetchRunTranscript(
  sidecar: SidecarInfo,
  sessionId: string,
  runId: string,
): Promise<{ messages: RunTranscriptMessage[]; status?: string }> {
  const res = await sidecarFetch(
    sidecar,
    `/v1/runs/${encodeURIComponent(runId)}/transcript?session_id=${encodeURIComponent(sessionId)}`,
  );
  if (!res.ok) throw new Error(`Transcript fetch failed (${res.status})`);
  return res.json() as Promise<{ messages: RunTranscriptMessage[]; status?: string }>;
}

export interface UserSkillRow {
  id: string;
  title: string;
  path: string;
}

export interface UserSkillsCatalog {
  count: number;
  root: string;
  skills: UserSkillRow[];
}

export async function fetchUserSkills(sidecar: SidecarInfo): Promise<UserSkillsCatalog> {
  const res = await sidecarFetch(sidecar, "/v1/skills");
  if (!res.ok) throw new Error(`Skills list failed (${res.status})`);
  return res.json() as Promise<UserSkillsCatalog>;
}

export interface MemoryHostRow {
  scope: string;
  path: string;
  prefs: number;
  facts: number;
  notes: number;
}

export interface MemoryMetaCatalog {
  data_dir: string;
  memory_dir?: string;
  user_path: string;
  hosts_dir: string;
  targets_dir?: string;
  user: { path: string; prefs: number; notes: number };
  hosts: MemoryHostRow[];
  host_count: number;
}

export async function fetchMemoryMeta(sidecar: SidecarInfo): Promise<MemoryMetaCatalog> {
  const res = await sidecarFetch(sidecar, "/v1/memory/meta");
  if (!res.ok) throw new Error(`Memory meta failed (${res.status})`);
  return res.json() as Promise<MemoryMetaCatalog>;
}

export async function revealLocalPath(path: string): Promise<void> {
  if (isE2eBrowserMode()) return;
  await invoke("reveal_local_path", { path });
}
