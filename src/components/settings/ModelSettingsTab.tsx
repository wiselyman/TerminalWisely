import { useDownloadSettingsStore } from "../../stores/downloadSettingsStore";
import { AiModelProfilesEditor } from "../aiEngineer/AiModelProfilesEditor";

export function ModelSettingsTab() {
  const setSettingsOpen = useDownloadSettingsStore((s) => s.setSettingsOpen);
  return (
    <div className="ai-engineer-settings ai-engineer-settings-embedded" data-testid="settings-models">
      <AiModelProfilesEditor onDone={() => setSettingsOpen(false)} />
    </div>
  );
}
