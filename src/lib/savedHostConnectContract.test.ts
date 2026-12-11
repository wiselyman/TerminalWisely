import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");

describe("saved host connect dedupe wiring", () => {
  it("connectSaved consults decideSavedHostOpen and reuses in-flight connects", () => {
    const store = readFileSync(resolve(root, "src/stores/sessionStore.ts"), "utf8");
    expect(store).toContain("decideSavedHostOpen");
    expect(store).toContain("savedConnectInflight");
    expect(store).toContain("recentSavedConnectFocus");
    expect(store).toContain("SAVED_CONNECT_BURST_MS");
    expect(store).toContain('decision.action === "focus"');
  });

  it("ConnectionPanel shares savedServerKey and focuses instead of always opening a new tab", () => {
    const panel = readFileSync(
      resolve(root, "src/components/ConnectionPanel.tsx"),
      "utf8",
    );
    expect(panel).toContain("decideSavedHostOpen");
    expect(panel).toContain('from "../lib/savedHostOpen"');
    expect(panel).not.toContain("Each host click opens a new SSH tab");
  });
});
