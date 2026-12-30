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

describe("FileWisely Chrome document tabs", () => {
  const tabCss = readFileSync(resolve(root, "src/components/desktop/EditorWiselyWindow.css"), "utf8");
  const windowCss = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.css"), "utf8");
  const fileWindow = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.tsx"), "utf8");
  const editorWindow = readFileSync(resolve(root, "src/components/desktop/EditorWiselyWindow.tsx"), "utf8");

  it("connects the active tab to the content pane instead of drawing a boxed button", () => {
    const active = rule(tabCss, ".editorwisely-tab.active");
    expect(active).toContain("background:var(--tw-surface)");
    expect(active).toContain("border-radius:var(--tw-radius-md) var(--tw-radius-md) 0 0");
    expect(active).not.toContain("border:1px");
    expect(active).not.toContain("accent-muted");

    const tab = rule(tabCss, ".editorwisely-tab");
    expect(tab).toContain("background:transparent");
    expect(tab).toContain("border-radius:var(--tw-radius-md) var(--tw-radius-md) 0 0");
    expect(tab).toContain("min-width:48px");
    expect(tab).not.toContain("background:var(--tw-surface-2)");

    const strip = rule(tabCss, ".editorwisely-tabs");
    expect(strip).toContain("align-items:flex-end");
    expect(strip).toContain("align-self:flex-end");
    expect(strip).toContain("overflow:hidden");
    expect(strip).toContain("height:30px");
    expect(strip).toContain("background:transparent");
    expect(strip).not.toContain("height:36px");
    expect(strip).not.toContain("flex:0 0 auto");
    expect(strip).not.toContain("width:100%");

    const shoulder = rule(tabCss, ".editorwisely-tab.active::before");
    expect(shoulder).toContain("var(--tw-surface)");
    expect(rule(tabCss, ".editorwisely-tab.active::after")).toContain("var(--tw-surface)");

    const close = rule(tabCss, ".editorwisely-tab > button:last-child");
    expect(close).toContain("color:transparent");
    expect(close).toContain("flex:0 0 auto");
    expect(tabCss).not.toContain("display:none");
    expect(tabCss.replace(/\s+/g, "")).toContain(
      ".editorwisely-tab.active>button:last-child,.editorwisely-tab:hover>button:last-child,.editorwisely-tab>button:last-child:focus-visible{color:inherit;}",
    );
  });

  it("keeps both document tab strips in the title-bar band", () => {
    expect(fileWindow).toContain("headerStart={treeToggle}");
    expect(fileWindow).toContain("leading={null}");
    expect(fileWindow).not.toMatch(/\bshowWindowTitle\b/);
    expect(fileWindow).toContain('headerLeadingActions={fileTabs.length ? <div className="editorwisely-tabs filewisely-document-tabs"');
    expect(fileWindow).toContain("filewisely-tree-toggle");
    expect(fileWindow).not.toContain("headerLeading={treeToggle}");
    expect(fileWindow).not.toContain(": treeToggle}");
    expect(editorWindow).toContain('headerLeadingActions={showTabs ? <div className="editorwisely-tabs"');
    const desktopWindow = readFileSync(resolve(root, "src/components/desktop/DesktopAppWindow.tsx"), "utf8");
    expect(desktopWindow).toContain("leading !== undefined");
    // Maximized: the title leads the chip; apps without a window title (FileWisely) start with headerStart.
    expect(desktopWindow).toMatch(/\{showWindowTitle \? \(\s*<span\s+className="desktop-app-window-maximized-title"/);
    expect(desktopWindow.indexOf("{headerStart}")).toBeLessThan(
      desktopWindow.indexOf('className="desktop-app-window-title"'),
    );
    expect(fileWindow).toContain("title={name}");
    expect(editorWindow).toContain("title={name}");
    expect(windowCss).not.toContain(".filewisely-window:has(> .filewisely-document-tabs)");
    expect(windowCss).not.toContain(".filewisely-workspace > .filewisely-tree-toggle");

    expect(rule(windowCss, ".desktop-app-window-head:has(.filewisely-document-tabs)").replace(/\s+/g, "")).toContain("border-bottom:0");
    const spacer = rule(windowCss, ".desktop-app-window-head.is-compact:has(.filewisely-document-tabs) .desktop-app-window-title-wrap.is-spacer");
    expect(spacer.replace(/\s+/g, "")).toContain("flex:000");
    expect(spacer).toContain("width: 0");

    const filesCss = readFileSync(resolve(root, "src/styles/files.css"), "utf8").replace(/\s+/g, "");
    expect(filesCss).toContain(".desktop-app-window-head.has-visible-title{min-height:28px;height:28px;");
    expect(filesCss).toContain(
      ".desktop-app-window-head.preview-panel-head:has(.filewisely-document-tabs){min-height:36px;height:36px;",
    );
  });
});

describe("FileWisely preview status chrome", () => {
  const windowCss = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.css"), "utf8");
  const fileWindow = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.tsx"), "utf8");
  const previewSource = readFileSync(resolve(root, "src/components/desktop/FileWiselyDocumentPreview.tsx"), "utf8");
  const kindleSource = readFileSync(resolve(root, "src/components/preview/KindleBookPreview.tsx"), "utf8");

  it("uses the existing empty-state instead of a centered sentence", () => {
    expect(fileWindow).toContain('className="empty-state filewisely-message"');
    expect(previewSource).toContain('className="empty-state"');
    expect(kindleSource).toContain('className="empty-state"');
    expect(previewSource).toContain("fileWisely.loadingPreview");
    expect(previewSource).not.toContain("fileWisely.waitingPreview");
    expect(kindleSource).toContain("fileWisely.waitingPreview");
    expect(fileWindow).toContain("fileWisely.unsupportedPreview");

    const message = rule(windowCss, ".filewisely-content > .filewisely-message");
    expect(message).toContain("align-self: flex-start");
    expect(message).not.toContain("place-items: center");
    expect(message).not.toContain("text-align: center");
    expect(message).not.toContain("justify-content: center");

    const status = rule(windowCss, ".filewisely-content .empty-state:not(.filewisely-message)");
    expect(status).toContain("place-items: center");
    expect(status).toContain("flex: 1 1 auto");
    expect(status).toMatch(/padding:\s*24px 16px/);
    expect(status).toContain("text-align: center");
  });
});

describe("maximized desktop fill", () => {
  const desktopCss = readFileSync(resolve(root, "src/styles/desktop.css"), "utf8");
  const appCss = readFileSync(resolve(root, "src/App.css"), "utf8");
  const fileCss = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.css"), "utf8");
  const markCss = readFileSync(resolve(root, "src/components/desktop/MarkWiselyWindow.css"), "utf8");

  it("drops dock margin so a maximized window can reach the stage bottom", () => {
    const dock = rule(desktopCss, ".host-desktop-stage.has-maximized-app .host-desktop-dock");
    expect(dock).toContain("position: absolute");
    expect(dock).toMatch(/margin:\s*0/);
  });

  it("removes maximized Workbench boundary hairlines", () => {
    const titlebar = rule(appCss, ".app-shell.desktop-app-chrome-mode .chrome-titlebar");
    expect(titlebar.replace(/\s+/g, "")).toMatch(/border-bottom:\s*0/);

    const body = rule(
      desktopCss,
      ".host-desktop-surface .desktop-app-float.is-maximized .desktop-app-window-body",
    );
    expect(body).toContain("background: var(--tw-surface)");

    const embedded = rule(
      fileCss,
      ".host-desktop-surface .desktop-app-float.is-maximized .filewisely-content .desktop-app-embedded-actions",
    );
    expect(embedded.replace(/\s+/g, "")).toMatch(/border-bottom:\s*0/);

    expect(markCss.replace(/\s+/g, "")).toMatch(
      /\.markwisely-editor\.vditor\{[^}]*border:(none|0)/,
    );
  });
});

describe("Home toasts", () => {
  const homeCss = readFileSync(resolve(root, "src/styles/home.css"), "utf8");
  const dialogsCss = readFileSync(resolve(root, "src/styles/dialogs.css"), "utf8");
  const app = readFileSync(resolve(root, "src/App.tsx"), "utf8");

  it("shows the status bar toasts on Home, above dialogs, in the bottom-right corner", () => {
    expect(app).toMatch(/homeOpen \? \(\s*<div className="home-toasts">\s*<StatusBarToasts \/>/);
    const holder = rule(homeCss, ".home-toasts");
    expect(holder).toContain("position: fixed");
    expect(holder).toMatch(/right: \d+px/);
    expect(holder).toMatch(/bottom: \d+px/);
    const zIndex = Number(holder.match(/z-index: (\d+)/)?.[1]);
    const backdropZ = Number(rule(dialogsCss, ".modal-backdrop").match(/z-index: (\d+)/)?.[1]);
    expect(zIndex).toBeGreaterThan(backdropZ);
    expect(holder).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});

describe("Home host directory chrome", () => {
  const homeCss = readFileSync(resolve(root, "src/styles/home.css"), "utf8");
  const homeDirectory = readFileSync(
    resolve(root, "src/components/home/HomeHostDirectory.tsx"),
    "utf8",
  );

  it("keeps group headers as dense rows instead of a full-width muted band", () => {
    expect(homeCss.replace(/\s+/g, "")).not.toMatch(/\.home-host-section-header\{[^}]*accent-muted/);
    expect(homeCss.replace(/\s+/g, "")).not.toMatch(/\.home-host-section-header\{[^}]*border-left:4px/);
    const title = rule(homeCss, ".home-host-section-header h2");
    expect(title).toContain("var(--tw-font-dense)");
    expect(title).not.toContain("1.15rem");
  });

  it("keeps host cards flat instead of glass with floating shadow", () => {
    const card = rule(homeCss, ".home-host-card");
    expect(card).toContain("background: var(--tw-surface)");
    expect(card).not.toContain("var(--tw-glass)");
    expect(card).not.toContain("backdrop-filter");
    expect(card).not.toContain("0 8px 22px");
    expect(homeCss).toMatch(/\.home-host-card:hover[^}]*var\(--tw-accent-emphasis\)/);
    expect(homeCss.replace(/\s+/g, "")).not.toMatch(/\.home-host-card:hover[^}]*translateY/);
  });

  it("uses a dashed empty-state drop zone for empty groups", () => {
    expect(homeDirectory).toContain("empty-state home-host-section-empty");
    const empty = rule(homeCss, ".home-host-section-empty");
    expect(empty).toMatch(/border:\s*1px dashed/);
    expect(empty).toMatch(/min-height:\s*56px/);
  });

  it("puts a settings gear in the toolbar that reuses the toolbar button chrome", () => {
    expect(homeDirectory).toContain('data-testid="home-settings-button"');
    expect(homeDirectory).toContain("onOpenSettings");
    expect(rule(homeCss, ".home-host-settings")).toContain("min-height: 36px");
  });

  it("summarises the saved host total in the toolbar", () => {
    expect(homeDirectory).toContain("home-host-directory-summary");
    expect(homeDirectory).toContain("homeDirectoryHostCount");
  });

  it("keeps the light canvas below glare level with cards on white", () => {
    const tokens = readFileSync(resolve(root, "src/styles/tokens.css"), "utf8");
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--tw-canvas:\s*#e6e9ec/);
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--tw-bg:\s*#f1f2f4/);
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--tw-surface:\s*#ffffff/);
    expect(tokens).toMatch(/\[data-theme="light"\][\s\S]*--tw-border:\s*#c3c8cd/);
    expect(tokens).toMatch(/--tw-canvas:\s*#12151b/);
  });
});

describe("SSH terminal inset", () => {
  const desktopCss = readFileSync(resolve(root, "src/styles/desktop.css"), "utf8");

  it("paints the terminal padding with the same background as the canvas", () => {
    const inner = desktopCss.match(/(?:^|\n)\.terminal-view-inner\s*\{([^}]*)\}/);
    expect(inner?.[1] ?? "").toContain("padding: 8px 12px");
    expect(inner?.[1] ?? "").toContain("background: var(--tw-terminal-bg)");
  });
});

describe("desktop floating window radius", () => {
  const desktopCss = readFileSync(resolve(root, "src/styles/desktop.css"), "utf8");
  const filesCss = readFileSync(resolve(root, "src/styles/files.css"), "utf8");

  it("keeps floating host windows rounded and only squares maximized ones", () => {
    const floatBase = rule(filesCss, ".preview-float-window");
    expect(floatBase).toMatch(/border-radius:\s*(12px|14px|var\(--tw-radius-lg\)|var\(--tw-radius-xl\))/);

    expect(desktopCss).toMatch(
      /\.host-desktop-surface\s+\.desktop-app-float\s+\.preview-float-window\s*,\s*\.host-desktop-surface\s+\.desktop-app-float\.is-maximized\s+\.preview-float-window\s*,\s*\.host-desktop-surface\s+\.desktop-app-float\.is-snapped\s+\.preview-float-window\s*\{\s*width:\s*100%;\s*height:\s*100%;\s*max-width:\s*none;\s*max-height:\s*none;\s*min-width:\s*0;\s*min-height:\s*0;\s*\}/,
    );
    expect(desktopCss).toMatch(
      /\.host-desktop-surface\s+\.desktop-app-float\.is-maximized\s+\.preview-float-window\s*,\s*\.host-desktop-surface\s+\.desktop-app-float\.is-snapped\s+\.preview-float-window\s*\{\s*border:\s*0;\s*box-shadow:\s*none;\s*border-radius:\s*0;\s*\}/,
    );
  });
});
