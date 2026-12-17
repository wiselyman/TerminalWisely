import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("../i18n", () => ({ default: { t: (key: string) => key } }));

import { openAppSettings, useDownloadSettingsStore } from "./downloadSettingsStore";

describe("settings dialog tab state", () => {
  beforeEach(() => {
    useDownloadSettingsStore.setState({ settingsOpen: false, settingsTab: "general" });
  });

  it("opens on the General tab by default", () => {
    openAppSettings();
    const state = useDownloadSettingsStore.getState();
    expect(state.settingsOpen).toBe(true);
    expect(state.settingsTab).toBe("general");
  });

  it("can open straight onto another tab and resets to General on the next plain open", () => {
    openAppSettings("agents");
    expect(useDownloadSettingsStore.getState().settingsTab).toBe("agents");
    useDownloadSettingsStore.getState().setSettingsOpen(false);
    openAppSettings();
    expect(useDownloadSettingsStore.getState().settingsTab).toBe("general");
  });

  it("switches tabs without closing the dialog", () => {
    openAppSettings();
    useDownloadSettingsStore.getState().setSettingsTab("models");
    const state = useDownloadSettingsStore.getState();
    expect(state.settingsOpen).toBe(true);
    expect(state.settingsTab).toBe("models");
  });
});
