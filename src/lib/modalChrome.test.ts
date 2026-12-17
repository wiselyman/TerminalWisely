import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const css = ["dialogs.css"]
  .map((file) => readFileSync(resolve(root, "src/styles", file), "utf8"))
  .join("\n");
const html = readFileSync(resolve(root, "index.html"), "utf8");

function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  expect(match, selector).toBeTruthy();
  return match?.[1] ?? "";
}

describe("dialog chrome", () => {
  it("keeps dialog actions compact and on the trailing edge", () => {
    expect(rule(".modal-body .form-row")).toContain("justify-content: flex-end");
    expect(rule(".modal-body .form-row button")).toContain("flex: 0 0 auto");
    expect(rule(".modal-body .form-row button")).not.toContain("flex: 1");
  });

  it("builds the settings dialog as one Modal with General / Models / Agents tabs", () => {
    const dialog = readFileSync(resolve(root, "src/components/AppSettingsDialog.tsx"), "utf8");
    expect(dialog).toContain("<Modal");
    expect(dialog).toContain("wide");
    expect(dialog).toContain('role="tablist"');
    expect(dialog).toContain("ai-engineer-picker-tab");
    expect(dialog).toContain("data-testid={`settings-tab-${id}`}");
    for (const id of ["general", "models", "agents"]) {
      expect(dialog).toContain(`id: "${id}"`);
    }
    expect(dialog).toContain("<GeneralSettingsTab");
    expect(dialog).toContain("<ModelSettingsTab");
    expect(dialog).toContain("<AgentSettingsTab");
    expect(dialog).not.toContain("style={{");
    for (const file of ["GeneralSettingsTab", "ModelSettingsTab", "AgentSettingsTab"]) {
      const source = readFileSync(resolve(root, `src/components/settings/${file}.tsx`), "utf8");
      expect(source, file).not.toContain("style={{");
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}/);
      expect(source, file).not.toContain("<Modal");
    }
  });

  it("shares one model profile editor between the AI overlay and the settings Models tab", () => {
    const modelsTab = readFileSync(resolve(root, "src/components/settings/ModelSettingsTab.tsx"), "utf8");
    const overlay = readFileSync(resolve(root, "src/components/aiEngineer/AiEngineerSettings.tsx"), "utf8");
    const aiCss = readFileSync(resolve(root, "src/styles/ai-chat.css"), "utf8");
    expect(modelsTab).toContain("<AiModelProfilesEditor");
    expect(modelsTab).toContain("ai-engineer-settings-embedded");
    expect(overlay).toContain("<AiModelProfilesEditor");
    expect(overlay).not.toContain("listAiModels");
    const embedded = aiCss.match(/\.ai-engineer-settings-embedded\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(embedded).toContain("max-height: none");
    expect(embedded).toContain("border: none");
    expect(embedded).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it("turns off sentence capitalization for the whole window", () => {
    expect(html).toContain('autocapitalize="none"');
  });

  it("builds port forward as a compact table with an append button", () => {
    const windowSource = readFileSync(
      resolve(root, "src/components/desktop/PortForwardWindow.tsx"),
      "utf8",
    );
    const windowCss = readFileSync(
      resolve(root, "src/components/desktop/PortForwardWindow.css"),
      "utf8",
    );
    const en = JSON.parse(
      readFileSync(resolve(root, "src/i18n/locales/en/tools.json"), "utf8"),
    ) as Record<string, string>;
    const zh = JSON.parse(
      readFileSync(resolve(root, "src/i18n/locales/zh-CN/tools.json"), "utf8"),
    ) as Record<string, string>;
    expect(windowSource).toContain("<DesktopAppWindow");
    expect(windowSource).toContain("preferredFrame={{ width: 640, height: 280 }}");
    expect(windowSource).toContain("frameMin={{ width: 520, height: 200 }}");
    expect(windowSource).toContain('data-testid="port-forward-address"');
    expect(windowSource).toContain('data-testid="port-forward-copy"');
    expect(windowSource).toContain('data-testid="port-forward-hint"');
    expect(windowSource).toContain('data-testid="port-forward-intent-picker"');
    expect(windowSource).toContain('data-testid="port-forward-intent-local"');
    expect(windowSource).toContain('data-testid="port-forward-intent-remote"');
    expect(windowSource).toContain('data-testid="port-forward-intent-dynamic"');
    expect(windowSource).toContain("portForward.shortLocal");
    expect(windowSource).toContain("portForward.cardLocalFlow");
    expect(windowSource).toContain("portForward.nodeServer");
    expect(windowSource).toContain("portForward.hintLocal");
    expect(windowSource).not.toContain("Skip wizard");
    expect(windowSource).not.toContain("Open here");
    expect(windowSource).not.toContain("<select");
    expect(windowSource).toContain('data-testid="port-forward-table"');
    expect(windowSource).toContain('data-testid="port-forward-add"');
    expect(windowSource).toContain("<ChromePlusIcon");
    expect(windowSource).not.toContain("connection-form");
    expect(windowSource).not.toContain("empty-state");
    expect(windowSource).not.toContain("<Modal");
    expect(windowSource).not.toContain("style={{");
    expect(windowSource).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(windowCss).toContain("var(--tw-");
    expect(windowCss).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(windowCss).not.toContain("60vh");
    expect(windowCss).toContain("flex: 0 0 auto");
    expect(windowCss).toContain("height: 28px");
    expect(en["portForward.name"]).toBe("Name");
    expect(zh["portForward.name"]).toBe("名称");
    expect(en["portForward.remotePort"]).toBe("Server port");
    expect(zh["portForward.remotePort"]).toBe("服务器端口");
    expect(en["portForward.localPort"]).toBe("Local port");
    expect(zh["portForward.localPort"]).toBe("本机端口");
    expect(en["portForward.shortLocal"]).toBe("Here");
    expect(zh["portForward.shortLocal"]).toBe("接来");
    expect(en["portForward.shortRemote"]).toBe("Back");
    expect(zh["portForward.shortRemote"]).toBe("回连");
    expect(en["portForward.shortDynamic"]).toBe("Proxy");
    expect(zh["portForward.shortDynamic"]).toBe("代理");
    expect(zh["portForward.cardLocalFlow"]).toBe("服务器 → 本机");
    expect(zh["portForward.cardRemoteFlow"]).toBe("本机 ← 服务器");
    expect(zh["portForward.cardDynamicFlow"]).toBe("SOCKS 代理");
    expect(en["portForward.cardDynamicFlow"]).toBe("SOCKS proxy");
    expect(en["portForward.hintLocal"]).toBe("Paste here");
    expect(zh["portForward.hintLocal"]).toBe("本机填写");
    expect(windowSource).not.toContain("portForward.emptyHint");
  });
});
