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

describe("Files list chrome: no spare Home row, Name header flush", () => {
  const panel = readFileSync(resolve(root, "src/components/LocalFsPanel.tsx"), "utf8");
  const contents = readFileSync(
    resolve(root, "src/components/LocalFsContentsView.tsx"),
    "utf8",
  );
  const desktopCss = readFileSync(resolve(root, "src/styles/desktop.css"), "utf8");
  const filesCss = readFileSync(resolve(root, "src/styles/files.css"), "utf8");

  it("does not render a spare local-fs-tree-root Home row above the tree", () => {
    expect(panel).not.toContain("local-fs-tree-root");
    expect(panel).not.toContain("local-fs-tree-root-label");
    expect(filesCss).not.toMatch(/\.local-fs-tree-root\s*\{/);
  });

  it("aligns the list header grid with the icon column and drops the 44px fake pad", () => {
    expect(contents).toMatch(
      /local-fs-list-header[\s\S]*?local-fs-list-header-icon-spacer/,
    );
    const header = rule(desktopCss, ".local-fs-list-header");
    expect(header).toContain(
      "grid-template-columns: 22px minmax(160px, 1fr) minmax(120px, 180px) 180px",
    );
    expect(contents).toContain("localFs.colKind");
    expect(contents).toContain("localFs.colOpened");
    expect(contents).not.toContain("localFs.colPermissions");
    expect(header).not.toMatch(/padding:[^;]*44px/);
    expect(header).toMatch(/padding:\s*6px\s+12px/);

    const row = rule(desktopCss, ".local-fs-row");
    expect(row).toContain(
      "grid-template-columns: 22px minmax(160px, 1fr) minmax(120px, 180px) 180px",
    );
  });

  it("makes each sortable header a full-width cell with a separator between columns", () => {
    expect(contents).toContain('className="local-fs-list-header is-sortable"');
    const button = rule(desktopCss, '.local-fs-list-header [role="columnheader"] > button');
    expect(button).toContain("width: 100%");
    expect(button).toContain("height: 100%");
    expect(button).not.toContain("padding: 0;");
    const separator = rule(
      desktopCss,
      '.local-fs-list-header [role="columnheader"] + [role="columnheader"]',
    );
    expect(separator).toContain("border-left: 1px solid var(--tw-border)");
    const sortable = rule(filesCss, ".local-fs-list-header.is-sortable");
    expect(sortable).toContain("padding-block: 0");
    expect(sortable).toContain("align-items: stretch");
  });

  it("keeps the split resizer from painting a white seam beside the Name header", () => {
    const resizer = rule(desktopCss, ".local-fs-split-resizer");
    expect(resizer).toMatch(/margin-left:\s*-/);
    expect(resizer).toMatch(/margin-right:\s*-/);
    expect(resizer).toContain("background: transparent");
  });
});
