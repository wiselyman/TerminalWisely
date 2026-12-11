import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");

describe("outer product brand", () => {
  it("keeps install and OS dialog identity as TerminalWisely, not FileWisely", () => {
    const packageJson = JSON.parse(
      readFileSync(resolve(root, "package.json"), "utf8"),
    );
    const tauri = JSON.parse(
      readFileSync(resolve(root, "src-tauri/tauri.conf.json"), "utf8"),
    );
    expect(packageJson.productName).toBe("TerminalWisely");
    expect(tauri.productName).toBe("TerminalWisely");
    expect(tauri.app?.windows?.[0]?.title).toBe("TerminalWisely");
    expect(tauri.bundle?.macOS?.bundleName).toBe("TerminalWisely");
  });

  it("keeps in-app file workspace labels as Workbench", () => {
    const enWelcome = JSON.parse(
      readFileSync(resolve(root, "src/i18n/locales/en/welcome.json"), "utf8"),
    );
    const enTools = JSON.parse(
      readFileSync(resolve(root, "src/i18n/locales/en/tools.json"), "utf8"),
    );
    expect(enWelcome.productName).toBe("Workbench");
    expect(enTools["desktop.appFileWisely"]).toBe("Workbench");
    expect(enTools["editor.openWith"]).toBe("Open with Workbench");
  });
});
