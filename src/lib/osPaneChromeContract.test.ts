import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const tokens = readFileSync(resolve(root, "src/styles/tokens.css"), "utf8");
const filesCss = readFileSync(resolve(root, "src/styles/files.css"), "utf8");
const editorCss = readFileSync(
  resolve(root, "src/components/desktop/EditorWiselyWindow.css"),
  "utf8",
);
const fileWindowCss = readFileSync(
  resolve(root, "src/components/desktop/FileWiselyWindow.css"),
  "utf8",
);
const markCss = readFileSync(
  resolve(root, "src/components/desktop/MarkWiselyWindow.css"),
  "utf8",
);

function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  expect(match, selector).toBeTruthy();
  return (match?.[1] ?? "").replace(/\s+/g, " ").trim();
}

describe("OS pane chrome: Files and Workbench hierarchy", () => {
  it("exposes a shared tree-pane token on both themes", () => {
    expect(tokens).toMatch(/--tw-tree-pane:\s*color-mix\(in srgb,\s*var\(--tw-surface-2\)\s*52%,\s*var\(--tw-bg\)\)/);
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--tw-tree-pane:/);
  });

  it("paints Files and Workbench trees with the same gray mix token", () => {
    const filesTree = rule(filesCss, ".local-fs-split-tree");
    expect(filesTree).toContain("background: var(--tw-tree-pane)");

    const workbenchTree = rule(editorCss, ".editorwisely-tree");
    expect(workbenchTree.replace(/\s+/g, "")).toContain("background:var(--tw-tree-pane)");
  });

  it("keeps Workbench content and welcome on the white surface", () => {
    const fileWindow = rule(fileWindowCss, ".filewisely-window");
    expect(fileWindow).toContain("background: var(--tw-surface)");

    const editorWindow = rule(editorCss, ".editorwisely-window");
    expect(editorWindow.replace(/\s+/g, "")).toContain("background:var(--tw-surface)");

    const markBody = rule(markCss, ".markwisely-window-body");
    expect(markBody).toContain("background: var(--tw-surface)");
  });
});

describe("Workbench secondary toolbar band", () => {
  it("aligns tree head and editor toolbar height and layers the editor strip", () => {
    const treeHead = rule(editorCss, ".editorwisely-tree-head");
    const toolbar = rule(editorCss, ".editorwisely-toolbar");
    expect(treeHead.replace(/\s+/g, "")).toMatch(/min-height:36px/);
    expect(toolbar.replace(/\s+/g, "")).toMatch(/min-height:36px/);
    expect(toolbar.replace(/\s+/g, "")).toContain("background:var(--tw-bg)");
    expect(toolbar.replace(/\s+/g, "")).not.toContain("background:var(--tw-surface)");
  });
});

describe("OS float chrome: softer glass edge", () => {
  it("softens light glass-border and elevated shadow for system-like floats", () => {
    expect(tokens).toMatch(
      /\[data-theme="light"\][\s\S]*--tw-glass-border:\s*rgba\(\s*40,\s*60,\s*90,\s*0\.12\s*\)/,
    );
    expect(tokens).toMatch(
      /\[data-theme="light"\][\s\S]*--tw-elevated-shadow:\s*0\s+14px\s+40px\s+rgba\(\s*40,\s*60,\s*90,\s*0\.12\s*\),\s*0\s+0\s+0\s+0\.5px\s+rgba\(\s*40,\s*60,\s*90,\s*0\.06\s*\)/,
    );
    expect(tokens).not.toMatch(
      /\[data-theme="light"\][\s\S]*--tw-glass-border:\s*rgba\(\s*255,\s*255,\s*255,\s*0\.72\s*\)/,
    );
    expect(tokens).not.toMatch(
      /\[data-theme="light"\][\s\S]*--tw-elevated-shadow:[^;]*0\s+0\s+0\s+1px\s+rgba\(\s*255,\s*255,\s*255,\s*0\.55\s*\)/,
    );
  });

  it("exposes a softer chrome hairline token used by float titlebars", () => {
    expect(tokens).toMatch(/--tw-chrome-hairline:/);
    const previewHead = rule(filesCss, ".preview-panel-head");
    expect(previewHead).toContain("border-bottom: 1px solid var(--tw-chrome-hairline)");
  });
});
