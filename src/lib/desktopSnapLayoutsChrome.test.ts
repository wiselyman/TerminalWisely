import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const windowSource = readFileSync(
  resolve(root, "src/components/desktop/DesktopAppWindow.tsx"),
  "utf8",
);
const menuSource = readFileSync(
  resolve(root, "src/components/desktop/DesktopSnapLayoutsMenu.tsx"),
  "utf8",
);
const css = readFileSync(resolve(root, "src/styles/desktop.css"), "utf8");
const appCss = readFileSync(resolve(root, "src/App.css"), "utf8");
const editorCss = readFileSync(
  resolve(root, "src/components/desktop/EditorWiselyWindow.css"),
  "utf8",
);

function rule(source: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  expect(match, selector).toBeTruthy();
  return (match?.[1] ?? "").replace(/\s+/g, " ").trim();
}

describe("Desktop snap layouts chrome", () => {
  it("hooks the shared maximize control to the snap layouts menu", () => {
    expect(windowSource).toContain("DesktopSnapLayoutsMenu");
    expect(windowSource).toContain("desktop-snap-layouts-anchor");
    expect(windowSource).toContain("setSnapLayoutsOpen");
  });

  it("keeps click-to-maximize and exposes snap test ids", () => {
    expect(windowSource).toContain("setAppMaximized(appId, !maximized)");
    expect(windowSource).toContain("setAppSnapped");
    expect(windowSource).toContain('data-snapped={snapped ? "true" : "false"}');
    expect(menuSource).toContain('data-testid="desktop-snap-layouts"');
    expect(menuSource).toContain('data-testid="desktop-snap-cell"');
    expect(menuSource).toContain('data-testid="desktop-snap-fill-apps"');
    expect(menuSource).toContain("normalizeSnapRegion");
    expect(menuSource).toContain("setAppSnapped");
    expect(menuSource).toContain("desktop.snapFillHint");
  });

  it("styles the snap flyout with existing desktop tokens", () => {
    expect(css).toMatch(/\.desktop-snap-layouts\s*\{/);
    expect(css).toMatch(/--tw-surface/);
    expect(css).toMatch(/\.desktop-snap-cell:hover|\.desktop-snap-cell:focus-visible/);
    expect(css).toMatch(/\.desktop-app-float\.is-snapped/);
    expect(css).toMatch(/\.desktop-snap-seam-x/);
    expect(css).toMatch(/cursor:\s*col-resize/);
  });

  it("promotes a maximized app as a title chip (restore + close) with no minimize beside the OS controls", () => {
    expect(windowSource).toContain("desktop-app-window-chip-actions");
    const chipStart = windowSource.indexOf('className="desktop-app-window-chip-actions"');
    const chipBlock = windowSource.slice(chipStart, windowSource.indexOf("</span>", chipStart));
    expect(chipBlock).toContain("{restoreControl}");
    expect(chipBlock).toContain("{closeButton}");
    expect(chipBlock).not.toContain("{minimizeButton}");
    // Chip is only rendered for the maximized (promoted) header; minimize stays in the window header.
    expect(windowSource).toMatch(/\{maximized \? \(\s*<>[\s\S]*desktop-app-window-chip-actions/);
    expect(windowSource).toMatch(/\{maximized \? null : \(\s*<>\s*\{minimizeButton\}/);

    const chip = rule(
      appCss,
      ".app-shell.desktop-app-chrome-mode .chrome-maximized-app-controls .desktop-app-window-chip-actions",
    );
    expect(chip).toContain("display: inline-flex");
    expect(chip).toContain("border-right: 1px solid var(--tw-border)");
    expect(chip).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    // Chip is at the left edge: the snap flyout must open rightward, not clip off-screen.
    const flyout = rule(
      appCss,
      ".app-shell.desktop-app-chrome-mode .chrome-maximized-app-controls .desktop-app-window-chip-actions .desktop-snap-layouts",
    );
    expect(flyout).toContain("left: 0");
    expect(flyout).toContain("right: auto");
  });

  it("raises the maximized chrome titlebar above desktop floats so snap menus stay clickable", () => {
    const titlebar = rule(appCss, ".app-shell.desktop-app-chrome-mode .chrome-titlebar");
    const z = Number(titlebar.match(/z-index:\s*(\d+)/)?.[1] ?? NaN);
    expect(z).toBeGreaterThan(34000);
    expect(z).toBeLessThan(36000);
    expect(titlebar).toContain("overflow: visible");
  });

  it("flattens maximized Workbench tabs so the chrome titlebar has no top-left notch", () => {
    const tabs = rule(
      editorCss,
      ".app-shell.desktop-app-chrome-mode .chrome-maximized-app-controls .editorwisely-tabs",
    );
    expect(tabs).toContain("align-self: stretch");
    expect(tabs).toContain("height: 100%");
    expect(tabs).not.toContain("flex-end");

    const tab = rule(
      editorCss,
      ".app-shell.desktop-app-chrome-mode .chrome-maximized-app-controls .editorwisely-tab",
    );
    expect(tab).toMatch(/border-radius:\s*0/);
    expect(tab).toContain("height: 100%");

    const activeBefore = rule(
      editorCss,
      ".app-shell.desktop-app-chrome-mode .chrome-maximized-app-controls .editorwisely-tab.active::before",
    );
    const activeAfter = rule(
      editorCss,
      ".app-shell.desktop-app-chrome-mode .chrome-maximized-app-controls .editorwisely-tab.active::after",
    );
    expect(activeBefore).toContain("content: none");
    expect(activeAfter).toContain("content: none");

    const head = rule(
      appCss,
      ".app-shell.desktop-app-chrome-mode .chrome-maximized-app-controls .desktop-app-window-head.is-maximized",
    );
    expect(head).toContain("background: var(--tw-surface)");
  });
});
