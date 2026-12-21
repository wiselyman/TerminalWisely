import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

describe("desktop shortcuts are keyed by host, not by the per-connection session id", () => {
  const callers = [
    "src/components/desktop/DesktopIcons.tsx",
    "src/components/LocalFsPanel.tsx",
    "src/components/desktop/useFileWiselyTreeMenu.tsx",
  ];

  for (const file of callers) {
    it(`${file} uses the shared shortcut key`, () => {
      const source = read(file);
      expect(source).toMatch(/desktopShortcutKey|DesktopShortcutKey/);
      expect(source).not.toContain("`ssh:${sessionId}`");
      expect(source).not.toMatch(/addShortcut\(\s*desktopTargetKey\(/);
      expect(source).not.toMatch(/targetKey\s*=\s*target\s*\?\s*desktopTargetKey\(/);
    });
  }
});
