import { useTranslation } from "react-i18next";
import { useAiEngineerStore } from "../../stores/aiEngineerStore";
import { AiModelProfilesEditor } from "./AiModelProfilesEditor";

export function AiEngineerSettings() {
  const { t } = useTranslation("tools");
  const setSettingsOpen = useAiEngineerStore((s) => s.setSettingsOpen);
  const close = () => setSettingsOpen(false);

  return (
    <div
      className="ai-engineer-settings-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
      role="presentation"
    >
      <div
        className="ai-engineer-settings ai-engineer-settings-wide"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t("aiEngineer.settings.title")}
      >
        <AiModelProfilesEditor
          onDone={close}
          renderHeader={({ title, back }) => (
            <header className="ai-engineer-settings-head">
              <div className="ai-engineer-settings-head-left">
                {back ? (
                  <button
                    type="button"
                    className="ai-engineer-icon-btn"
                    onClick={back}
                    aria-label="Back"
                  >
                    ←
                  </button>
                ) : null}
                <h3>{title}</h3>
              </div>
              <button
                type="button"
                className="ai-engineer-icon-btn"
                onClick={close}
                aria-label="Close"
              >
                ✕
              </button>
            </header>
          )}
        />
      </div>
    </div>
  );
}
