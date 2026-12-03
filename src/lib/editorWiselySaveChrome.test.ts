import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("EditorWisely save chrome", () => {
  const source = readFileSync(
    resolve(import.meta.dirname, "../components/desktop/EditorWiselyWindow.tsx"),
    "utf8",
  );

  it("signals dirty state on the save button instead of Saved/Unsaved text", () => {
    expect(source).toContain('data-testid="editorwisely-save"');
    expect(source).toContain("preview-toolbar-icon-primary");
    expect(source).toMatch(/preview-toolbar-icon-primary[\s\S]*dirty/);
    expect(source).not.toContain('t("editor.saved")');
    expect(source).not.toContain('t("editor.unsaved")');
  });
});
