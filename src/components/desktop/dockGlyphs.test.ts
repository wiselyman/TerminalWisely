import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AiEngineerIcon, FileWiselyIcon } from "../WorkspaceToolIcons";
import { getDesktopAppsForTarget } from "./desktopApps";

const root = resolve(import.meta.dirname, "../../..");
const sparklePath = "m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z";
const chatPath = "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z";
const playPath = "M8.6 11.2v6.8l5.8-3.4z";
const braceLeft = "M10 9.5c0-1.2.6-2 1.8-2";
const panelFrame = 'x="3" y="4" width="18" height="16" rx="2"';
const panelSplit = "M9 4v16";
const stackedBack = 'x="7" y="2" width="12" height="15" rx="2"';
const stackedFront = 'x="3" y="6" width="12" height="15" rx="2"';
const stackedLines = "M6 11h6M6 14h6M6 17h4";

function markup(icon: () => ReturnType<typeof AiEngineerIcon>) {
  return renderToStaticMarkup(createElement(icon));
}

describe("dock glyphs and workbench label", () => {
  it("draws a four-point sparkle on the AI dock tiles and keeps the sidebar chat bubble", () => {
    const ssh = getDesktopAppsForTarget({ kind: "ssh", sessionId: "host-1" });
    const local = getDesktopAppsForTarget({ kind: "local" });
    const aiLinux = ssh.find((app) => app.id === "aiLinux");
    const aiLocal = local.find((app) => app.id === "aiLocal");
    expect(aiLinux?.testId).toBe("dock-app-ai-linux");
    expect(aiLocal?.testId).toBe("dock-app-ai-local");

    const linuxGlyph = markup(aiLinux!.icon);
    const localGlyph = markup(aiLocal!.icon);
    expect(localGlyph).toBe(linuxGlyph);
    expect(linuxGlyph).toContain(sparklePath);
    expect(linuxGlyph.match(/<path\b/g)).toHaveLength(1);
    expect(linuxGlyph).toContain('fill="currentColor"');
    expect(linuxGlyph).not.toContain(chatPath);
    expect(linuxGlyph).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const sidebar = markup(AiEngineerIcon);
    expect(sidebar).toContain(chatPath);
    expect(sidebar).not.toContain(sparklePath);
  });

  it("draws stacked documents for workbench instead of a side-panel or play mark", () => {
    const fileApp = getDesktopAppsForTarget({ kind: "local" }).find((app) => app.id === "filewisely");
    expect(fileApp?.testId).toBe("dock-app-filewisely");
    expect(fileApp?.labelKey).toBe("desktop.appFileWisely");
    expect(fileApp?.icon).toBe(FileWiselyIcon);

    const glyph = markup(FileWiselyIcon);
    expect(glyph).toContain(stackedBack);
    expect(glyph).toContain(stackedFront);
    expect(glyph).toContain(stackedLines);
    expect(glyph).not.toContain(panelFrame);
    expect(glyph).not.toContain(panelSplit);
    expect(glyph).not.toContain(playPath);
    expect(glyph).not.toContain(braceLeft);
    expect(glyph).not.toContain("M6 3h8l4 4v14H6z");
    expect(glyph).not.toContain('fill="currentColor"');
    expect(glyph).not.toContain("<polygon");
    expect(glyph).not.toContain("<circle");
    expect(glyph).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it("keeps one file-workbench dock entry and the existing app order", () => {
    const localIds = getDesktopAppsForTarget({ kind: "local" }).map((app) => app.id);
    const sshIds = getDesktopAppsForTarget({ kind: "ssh", sessionId: "host-1" }).map((app) => app.id);
    expect(localIds).toEqual(["terminal", "aiLocal", "filewisely"]);
    expect(sshIds).toEqual([
      "files",
      "processes",
      "browser",
      "terminal",
      "aiLinux",
      "filewisely",
      "portforward",
    ]);
    expect(sshIds.filter((id) => id === "filewisely")).toHaveLength(1);
  });

  it("draws a stroke-only forward mark on the ssh port-forward dock tile", () => {
    const ssh = getDesktopAppsForTarget({ kind: "ssh", sessionId: "host-1" });
    const local = getDesktopAppsForTarget({ kind: "local" });
    const app = ssh.find((item) => item.id === "portforward");
    expect(app?.testId).toBe("dock-app-portforward");
    expect(app?.labelKey).toBe("desktop.appPortForward");
    expect(local.some((item) => item.id === "portforward")).toBe(false);
    const glyph = markup(app!.icon);
    expect(glyph).toContain('stroke="currentColor"');
    expect(glyph).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    const en = JSON.parse(readFileSync(resolve(root, "src/i18n/locales/en/tools.json"), "utf8")) as Record<string, string>;
    const zh = JSON.parse(readFileSync(resolve(root, "src/i18n/locales/zh-CN/tools.json"), "utf8")) as Record<string, string>;
    expect(en["desktop.appPortForward"]).toBe("Port Forward");
    expect(zh["desktop.appPortForward"]).toBe("端口转发");
    expect(en["portForward.held"]).toBe("Local port {{port}} is in use by {{holder}}");
    expect(zh["portForward.held"]).toBe("本地端口 {{port}} 已被 {{holder}} 占用");
    expect(en["portForward.busy"]).toBe("Local port {{port}} is in use by another program");
    expect(zh["portForward.busy"]).toBe("本地端口 {{port}} 已被其他程序占用");
    expect(zh["portForward.disconnected"]).toBe("先连上这台服务器");
  });

  it("shows Workbench / 工作台 on the existing dock and window-title key", () => {
    const en = JSON.parse(readFileSync(resolve(root, "src/i18n/locales/en/tools.json"), "utf8")) as Record<string, string>;
    const zh = JSON.parse(readFileSync(resolve(root, "src/i18n/locales/zh-CN/tools.json"), "utf8")) as Record<string, string>;
    const enWelcome = JSON.parse(readFileSync(resolve(root, "src/i18n/locales/en/welcome.json"), "utf8")) as { productName: string };
    const zhWelcome = JSON.parse(readFileSync(resolve(root, "src/i18n/locales/zh-CN/welcome.json"), "utf8")) as { productName: string };
    const windowSource = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.tsx"), "utf8");

    expect(en["desktop.appFileWisely"]).toBe("Workbench");
    expect(zh["desktop.appFileWisely"]).toBe("工作台");
    expect(en["editor.openWith"]).toBe("Open with Workbench");
    expect(zh["editor.openWith"]).toBe("用工作台打开");
    expect(enWelcome.productName).toBe("Workbench");
    expect(zhWelcome.productName).toBe("工作台");
    expect(windowSource).toContain('title={t("desktop.appFileWisely")}');
    expect(windowSource).toContain("leading={null}");
    expect(windowSource).not.toMatch(/\bshowWindowTitle\b/);
    const editorSource = readFileSync(resolve(root, "src/components/desktop/EditorWiselyWindow.tsx"), "utf8");
    expect(editorSource).toContain('title={t("desktop.appFileWisely")}');
    expect(editorSource).not.toContain('title="FileWisely"');
    expect(editorSource).not.toContain("<h2>FileWisely</h2>");
  });
});
