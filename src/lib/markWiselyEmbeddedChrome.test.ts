import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
// Windows checkouts use CRLF; the assertions below match LF source.
const windowSource = readFileSync(
  resolve(root, "src/components/desktop/MarkWiselyWindow.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");
const css = readFileSync(
  resolve(root, "src/components/desktop/FileWiselyWindow.css"),
  "utf8",
);

describe("Workbench-embedded MarkWisely chrome", () => {
  it("keeps source, menu, and outline on the trailing actions when embedded", () => {
    expect(windowSource).toContain("headerActions={editorTrailingActions}");
    expect(windowSource).toContain(
      'embedded\n      ? <div className="markwisely-embedded-tools">{markdownHeaderTools}{outlineToggle}</div>',
    );
    expect(windowSource).toContain(
      "const editorHeaderActions = embedded ? undefined : markdownHeaderTools ?? undefined;",
    );
  });

  it("does not mount the Markdown file sidebar or its toggle while embedded", () => {
    expect(windowSource).toContain("!embedded && editorPreferences.sidebarVisible ? <MarkWiselySidebar");
    expect(windowSource).toContain("{!embedded ? (");
    expect(windowSource).toContain('data-testid="markwisely-sidebar-toggle"');
  });

  it("right-aligns the embedded Markdown tool cluster", () => {
    expect(css).toMatch(/\.filewisely-content\s+\.desktop-app-embedded-actions/);
    expect(css).toMatch(/justify-content:\s*flex-end/);
  });

  it("opens the embedded document menu inward from the trailing cluster", () => {
    expect(css).toMatch(
      /\.filewisely-content\s+\.markwisely-embedded-tools\s+\.markwisely-header-menu\s*\{[^}]*left:\s*auto;[^}]*right:\s*0;/,
    );
  });
});
