import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");

function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  expect(match, selector).toBeTruthy();
  return (match?.[1] ?? "").replace(/\s+/g, " ").trim();
}

describe("MarkWisely / Workbench markdown pane fill", () => {
  const markCss = readFileSync(
    resolve(root, "src/components/desktop/MarkWiselyWindow.css"),
    "utf8",
  );
  const fileCss = readFileSync(
    resolve(root, "src/components/desktop/FileWiselyWindow.css"),
    "utf8",
  );

  it("keeps markwisely-window-body on the float flex chain without FileWisely nesting", () => {
    const body = rule(markCss, ".markwisely-window-body");
    expect(body).toContain("display: flex");
    expect(body).toContain("flex-direction: column");
    expect(body).toMatch(/flex:\s*1/);
    expect(body).toContain("min-height: 0");
    expect(body).toContain("height: 100%");
    expect(body).toContain("overflow: hidden");
    expect(body).toContain("color: var(--tw-fg)");
  });

  it("fills the Vditor host by absolute inset instead of nested height:100% alone", () => {
    const editorMatch = markCss.match(/(?:^|\n)\.markwisely-editor\s*\{([^}]*)\}/);
    expect(editorMatch, ".markwisely-editor").toBeTruthy();
    const editor = (editorMatch?.[1] ?? "").replace(/\s+/g, " ").trim();
    expect(editor).toContain("position: relative");
    expect(editor).toContain("flex: 1");
    expect(editor).toContain("min-height: 0");

    const compacted = markCss.replace(/\s+/g, "");
    expect(compacted).toMatch(
      /\.markwisely-editor\.vditor\{[^}]*position:absolute;[^}]*inset:0;/,
    );
  });

  it("gives FileWisely body the same fill contract as EditorWisely", () => {
    const windowRule = rule(fileCss, ".filewisely-window");
    expect(windowRule).toContain("display: flex");
    expect(windowRule).toContain("flex-direction: column");
    expect(windowRule).toContain("height: 100%");
    expect(windowRule).toContain("min-height: 0");
    expect(windowRule).toContain("color: var(--tw-fg)");
  });
});
