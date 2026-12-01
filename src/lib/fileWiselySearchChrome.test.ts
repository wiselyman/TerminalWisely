import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("FileWisely search chrome", () => {
  it("styles the find buttons with the existing surface and border", () => {
    const css = readFileSync(new URL("../components/desktop/EditorWiselyWindow.css", import.meta.url), "utf8");
    const rule = css.slice(css.indexOf(".editorwisely-cm .cm-search button.cm-button"));
    expect(rule).toContain("border:1px solid var(--tw-border)");
    expect(rule).toContain("background:var(--tw-surface)");
    expect(rule).toContain("color:var(--tw-fg)");
  });
});
