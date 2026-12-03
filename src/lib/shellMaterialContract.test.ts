import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const tokens = readFileSync(resolve(root, "src/styles/tokens.css"), "utf8");
const desktopCss = readFileSync(resolve(root, "src/styles/desktop.css"), "utf8");
const filesCss = readFileSync(resolve(root, "src/styles/files.css"), "utf8");
const dialogsCss = readFileSync(resolve(root, "src/styles/dialogs.css"), "utf8");
const desktopPanel = readFileSync(resolve(root, "src/components/desktop/DesktopPanel.tsx"), "utf8");

function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  expect(match, selector).toBeTruthy();
  return (match?.[1] ?? "").replace(/\s+/g, " ").trim();
}

describe("0.1.5 Dual shell material tokens", () => {
  it("exposes glass and elevation material variables on both themes", () => {
    for (const name of [
      "--tw-glass:",
      "--tw-glass-border:",
      "--tw-elevated-shadow:",
      "--tw-titlebar-bg:",
      "--tw-radius-xl:",
      "--tw-chrome-blur:",
    ]) {
      expect(tokens).toContain(name);
    }
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--tw-glass:/);
  });

  it("uses Soft Neutral light canvas and Cool Graphite dark canvas", () => {
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--tw-canvas:\s*#e6e9ec/);
    expect(tokens).toMatch(/--tw-canvas:\s*#12151b/);
    expect(tokens).not.toContain("--tw-canvas: #0c1118");
    expect(tokens).not.toMatch(/\[data-theme="light"\][\s\S]*--tw-canvas:\s*#eef2f7/);
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--tw-border:\s*#c3c8cd/);
    expect(tokens).not.toMatch(/\[data-theme="light"\][\s\S]*--tw-border:\s*#d5dde8/);
  });

  it("provides a multi-layer stage atmosphere instead of a flat fill", () => {
    expect(tokens).toContain("--tw-stage-atmosphere:");
    expect(tokens).toMatch(/--tw-stage-atmosphere:\s*[^;]*radial-gradient/);
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--tw-stage-atmosphere:\s*[^;]*radial-gradient/);
    const stage = rule(desktopCss, ".host-desktop-stage");
    expect(stage).toContain("var(--tw-stage-atmosphere)");
    expect(desktopCss).toMatch(/\.host-desktop-stage::before\s*\{[^}]*background-image:/);
  });
});

describe("0.1.5 shell window materials", () => {
  it("frosts floating windows with material tokens", () => {
    const floatBase = rule(filesCss, ".preview-float-window");
    expect(floatBase).toMatch(/border-radius:\s*(14px|var\(--tw-radius-xl\)|var\(--tw-radius-lg\))/);
    expect(floatBase).toContain("var(--tw-elevated-shadow)");
    expect(floatBase).toContain("var(--tw-glass-border)");
    expect(`${filesCss}\n${desktopCss}`).toMatch(
      /backdrop-filter:\s*blur\(var\(--tw-chrome-blur\)\)/,
    );
  });
});

describe("0.1.5 dock materials without desktop menubar", () => {
  it("frosts the dock and does not render a desktop menubar", () => {
    expect(desktopCss).toMatch(/\.host-desktop-dock\s*\{[^}]*var\(--tw-glass\)/);
    expect(desktopPanel).not.toContain("host-desktop-menubar");
    expect(desktopPanel).not.toContain("DesktopClock");
    expect(desktopPanel).not.toContain("host-desktop-menubar-brand");
  });
});

describe("0.1.5 modal materials", () => {
  it("uses elevated glass materials on dialogs without changing action layout", () => {
    const modal = rule(dialogsCss, ".modal");
    expect(modal).toMatch(/var\(--tw-(glass|elevated-shadow|surface)/);
  });
});
