import { useTranslation } from "react-i18next";
import { useDownloadSettingsStore, type SettingsTab } from "../stores/downloadSettingsStore";
import { Modal } from "./Modal";
import { AgentSettingsTab } from "./settings/AgentSettingsTab";
import { GeneralSettingsTab } from "./settings/GeneralSettingsTab";
import { ModelSettingsTab } from "./settings/ModelSettingsTab";

const TABS: { id: SettingsTab; labelKey: string }[] = [
  { id: "general", labelKey: "settingsTabGeneral" },
  { id: "models", labelKey: "settingsTabModels" },
  { id: "agents", labelKey: "settingsTabAgents" },
];

export function AppSettingsDialog() {
  const { t } = useTranslation("shell");
  const open = useDownloadSettingsStore((s) => s.settingsOpen);
  const tab = useDownloadSettingsStore((s) => s.settingsTab);
  const setSettingsOpen = useDownloadSettingsStore((s) => s.setSettingsOpen);
  const setSettingsTab = useDownloadSettingsStore((s) => s.setSettingsTab);

  if (!open) return null;

  return (
    <Modal title={t("settingsTitle")} onClose={() => setSettingsOpen(false)} wide>
      <div className="ai-engineer-picker-tabs" role="tablist" data-testid="settings-tabs">
        {TABS.map(({ id, labelKey }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`ai-engineer-picker-tab${tab === id ? " active" : ""}`}
            data-testid={`settings-tab-${id}`}
            onClick={() => setSettingsTab(id)}
          >
            {t(labelKey)}
          </button>
        ))}
      </div>
      {tab === "general" ? <GeneralSettingsTab /> : null}
      {tab === "models" ? <ModelSettingsTab /> : null}
      {tab === "agents" ? <AgentSettingsTab /> : null}
    </Modal>
  );
}
