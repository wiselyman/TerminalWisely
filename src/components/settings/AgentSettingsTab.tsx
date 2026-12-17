import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ensureSidecar, probeRuntime, type RuntimeProbeResult } from "../../lib/aiEngineer/api";
import {
  AGENT_KINDS,
  describeAgentRow,
  withAgentBinDir,
  type LocalAgentKind,
} from "../../lib/aiEngineer/agentBinDirs";
import { runtimeStatusTitleKey } from "../../lib/aiEngineer/cursorRuntimeStatus";
import { formatAppError } from "../../lib/formatAppError";
import { useAiEngineerStore } from "../../stores/aiEngineerStore";
import { useDownloadSettingsStore } from "../../stores/downloadSettingsStore";
import { useToastStore } from "../../stores/toastStore";

type Probes = Partial<Record<LocalAgentKind, RuntimeProbeResult>>;

export function AgentSettingsTab() {
  const { t } = useTranslation("shell");
  const { t: tTools } = useTranslation("tools");
  const settings = useAiEngineerStore((s) => s.settings);
  const refreshSettings = useAiEngineerStore((s) => s.refreshSettings);
  const saveSettings = useAiEngineerStore((s) => s.saveSettings);
  const pickDirectory = useDownloadSettingsStore((s) => s.pickDownloadDirectory);
  const pushToast = useToastStore((s) => s.pushToast);
  const [probes, setProbes] = useState<Probes>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const probedOnce = useRef(false);
  const dirs = settings?.agent_bin_dirs;

  const probeKinds = useCallback(
    async (kinds: readonly LocalAgentKind[], dirMap: Record<string, string>) => {
      setError(null);
      setBusy(true);
      setProbes((prev) => {
        const next = { ...prev };
        for (const kind of kinds) delete next[kind];
        return next;
      });
      try {
        const sidecar = await ensureSidecar();
        await Promise.all(
          kinds.map(async (kind) => {
            const result = await probeRuntime(sidecar, kind, dirMap[kind] ?? "");
            setProbes((prev) => ({ ...prev, [kind]: result }));
          }),
        );
      } catch (err) {
        setError(formatAppError(err));
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    if (!settings || probedOnce.current) return;
    probedOnce.current = true;
    void probeKinds(AGENT_KINDS, settings.agent_bin_dirs ?? {});
  }, [settings, probeKinds]);

  const changeDir = async (kind: LocalAgentKind, dir: string | null) => {
    const next = withAgentBinDir(dirs, kind, dir);
    try {
      await saveSettings({ agent_bin_dirs: next });
    } catch (err) {
      pushToast(formatAppError(err), false);
      return;
    }
    await probeKinds([kind], next);
  };

  const chooseDir = async (kind: LocalAgentKind) => {
    try {
      const picked = await pickDirectory(
        t("settingsAgentChooseTitle", { agent: tTools(`aiEngineer.runtime.${kind}`) }),
      );
      if (picked) await changeDir(kind, picked);
    } catch (err) {
      pushToast(formatAppError(err), false);
    }
  };

  return (
    <div className="ai-engineer-settings ai-engineer-settings-embedded" data-testid="settings-agents">
      <div className="ai-engineer-settings-body">
        <p className="app-settings-hint">{t("settingsAgentsHint")}</p>
        {error ? (
          <p className="ai-engineer-settings-error" data-testid="settings-agents-error">
            {t("settingsAgentProbeFailed", { error })}
          </p>
        ) : null}
        <ul className="ai-engineer-profile-list">
          {AGENT_KINDS.map((kind) => {
            const row = describeAgentRow(kind, probes[kind], dirs);
            return (
              <li
                key={kind}
                className="ai-engineer-profile-row"
                data-testid={`settings-agent-${kind}`}
                data-status={row.status}
              >
                <div className="ai-engineer-profile-meta">
                  <div className="ai-engineer-profile-name">
                    {tTools(`aiEngineer.runtime.${kind}`)}
                  </div>
                  <div className="ai-engineer-profile-sub" data-testid={`settings-agent-status-${kind}`}>
                    {tTools(runtimeStatusTitleKey(row.status))}
                  </div>
                  <div className="ai-engineer-profile-sub" data-testid={`settings-agent-binary-${kind}`}>
                    {row.checking
                      ? "…"
                      : row.binary
                        ? t("settingsAgentDetected", { path: row.binary })
                        : t("settingsAgentNotFound")}
                  </div>
                  <div className="ai-engineer-profile-sub" data-testid={`settings-agent-dir-${kind}`}>
                    {row.dir
                      ? t("settingsAgentFolder", { path: row.dir })
                      : t("settingsAgentFolderAuto")}
                  </div>
                </div>
                <div className="ai-engineer-profile-actions">
                  <button
                    type="button"
                    className="ai-engineer-text-btn"
                    data-testid={`settings-agent-choose-${kind}`}
                    disabled={busy}
                    onClick={() => void chooseDir(kind)}
                  >
                    {t("settingsChooseFolder")}
                  </button>
                  {row.dir ? (
                    <button
                      type="button"
                      className="ai-engineer-text-btn"
                      data-testid={`settings-agent-clear-${kind}`}
                      disabled={busy}
                      onClick={() => void changeDir(kind, null)}
                    >
                      {t("settingsAgentClear")}
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="ai-engineer-approval-actions">
          <button
            type="button"
            className="find-panel-run"
            data-testid="settings-agents-recheck"
            disabled={busy}
            onClick={() => void probeKinds(AGENT_KINDS, dirs ?? {})}
          >
            {tTools("aiEngineer.runtime.recheck")}
          </button>
        </div>
      </div>
    </div>
  );
}
