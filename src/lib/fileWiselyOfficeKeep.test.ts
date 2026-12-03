/** @vitest-environment jsdom */
import { createElement, useEffect, useState } from "react";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FileWiselyKeptPreviews } from "../components/desktop/FileWiselyKeptPreviews";
import { containedSlideBox, fitOfficeSlides, keptPreviewMounts, nextWarmPdfPaths } from "./fileWiselyOfficeKeep";
import {
  configurePreviewByteCacheForTests,
  loadPreviewBytes,
  resetPreviewByteCacheForTests,
} from "./previewByteCache";

const openPaths = ["/docs/brief.docx", "/docs/deck.pptx", "/docs/grid.xlsx"];
let loads: string[] = [];
let root: Root | null = null;
let host: HTMLDivElement | null = null;

function Probe({ path }: { path: string }) {
  const cached = peekReady(path);
  const [text, setText] = useState(cached ? "ready" : "loading");
  useEffect(() => {
    let cancel = false;
    void loadPreviewBytes(path, async () => {
      loads.push(path);
      return new Uint8Array([1]).buffer;
    }).then(() => {
      if (!cancel) setText("ready");
    });
    return () => {
      cancel = true;
    };
  }, [path]);
  return createElement("div", { "data-office": path }, text);
}

function peekReady(path: string): boolean {
  return loads.includes(path);
}

function renderKept(activePath: string, showPreviews: boolean) {
  act(() => {
    root?.render(createElement(FileWiselyKeptPreviews, {
      paths: openPaths,
      activePath,
      showPreviews,
      renderPath: (path: string) => createElement(Probe, { path }),
    }));
  });
}

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  loads = [];
  resetPreviewByteCacheForTests();
});

describe("kept office previews", () => {
  it("lists every open preview and marks only the active one visible", () => {
    expect(keptPreviewMounts(openPaths, "/docs/deck.pptx", true)).toEqual([
      { path: "/docs/brief.docx", visible: false, mounted: false },
      { path: "/docs/deck.pptx", visible: true, mounted: true },
      { path: "/docs/grid.xlsx", visible: false, mounted: false },
    ]);
    expect(keptPreviewMounts(openPaths, "/docs/notes.txt", false).every((mount) => !mount.visible && !mount.mounted)).toBe(true);
  });

  it("keeps up to two warm PDF paths mounted while hidden so switch-back skips a cold engine start", () => {
    const mixed = ["/a.docx", "/one.pdf", "/two.pdf", "/three.pdf", "/b.xlsx"];
    const mounts = keptPreviewMounts(mixed, "/three.pdf", true, ["/two.pdf", "/one.pdf"]);
    expect(mounts.filter((m) => m.mounted).map((m) => m.path)).toEqual([
      "/two.pdf",
      "/three.pdf",
    ]);
    expect(mounts.find((m) => m.path === "/three.pdf")).toMatchObject({ visible: true, mounted: true });
    expect(mounts.find((m) => m.path === "/two.pdf")).toMatchObject({ visible: false, mounted: true });
    expect(mounts.find((m) => m.path === "/one.pdf")).toMatchObject({ mounted: false });
    expect(mounts.find((m) => m.path === "/a.docx")).toMatchObject({ mounted: false });
  });

  it("builds a two-slot warm PDF list from activation order", () => {
    expect(nextWarmPdfPaths([], "/docs/a.pdf")).toEqual(["/docs/a.pdf"]);
    expect(nextWarmPdfPaths(["/docs/a.pdf"], "/docs/b.pdf")).toEqual(["/docs/b.pdf", "/docs/a.pdf"]);
    expect(nextWarmPdfPaths(["/docs/b.pdf", "/docs/a.pdf"], "/docs/c.pdf")).toEqual([
      "/docs/c.pdf",
      "/docs/b.pdf",
    ]);
    expect(nextWarmPdfPaths(["/docs/c.pdf", "/docs/b.pdf"], "/docs/notes.docx")).toEqual([
      "/docs/c.pdf",
      "/docs/b.pdf",
    ]);
  });

  it("unmounts the viewer when the tab switches away and keeps hot bytes without a second read", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    renderKept("/docs/deck.pptx", true);
    await act(async () => {
      await Promise.resolve();
    });
    const slide = host.querySelector<HTMLElement>('[data-office="/docs/deck.pptx"]');
    expect(slide?.textContent).toBe("ready");

    renderKept("/docs/notes.txt", false);
    expect(host.querySelector('[data-office="/docs/deck.pptx"]')).toBeNull();
    expect(host.querySelector('[data-office="/docs/brief.docx"]')).toBeNull();

    renderKept("/docs/deck.pptx", true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.querySelector('[data-office="/docs/deck.pptx"]')?.textContent).toBe("ready");
    expect(host.textContent).not.toContain("loading");
    expect(loads.filter((path) => path === "/docs/deck.pptx")).toEqual(["/docs/deck.pptx"]);
  });

  it("allows a second read after the hot LRU evicts a cold document", async () => {
    configurePreviewByteCacheForTests({ maxEntries: 1, maxBytes: 1024 * 1024 });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    renderKept("/docs/deck.pptx", true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(loads.filter((path) => path === "/docs/deck.pptx")).toEqual(["/docs/deck.pptx"]);

    renderKept("/docs/brief.docx", true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(loads.filter((path) => path === "/docs/brief.docx")).toEqual(["/docs/brief.docx"]);

    renderKept("/docs/deck.pptx", true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(loads.filter((path) => path === "/docs/deck.pptx")).toEqual([
      "/docs/deck.pptx",
      "/docs/deck.pptx",
    ]);
  });
});

describe("slide contain box", () => {
  it("fits a wide slide inside a short pane without the file pixel box or clipping", () => {
    const box = containedSlideBox(800, 400, 1280, 720);
    expect(box).toEqual({ width: 1280 * (400 / 720), height: 400, offsetX: (800 - 1280 * (400 / 720)) / 2, offsetY: 0 });
    expect(box!.width).toBeLessThan(1280);
    expect(box!.height / box!.width).toBeCloseTo(720 / 1280);
    expect(box!.width).toBeLessThanOrEqual(800);
    expect(box!.height).toBeLessThanOrEqual(400);
  });

  it("centers a widescreen slide in a tall pane instead of leaving the spare space below", () => {
    const box = containedSlideBox(800, 900, 1280, 720);
    expect(box).toMatchObject({ width: 800, height: 450, offsetX: 0 });
    expect(box!.offsetY).toBeGreaterThan(0);
  });

  it("grows a binary slide past the 960px cap when the pane is wider", () => {
    const box = containedSlideBox(1400, 800, 960, 540);
    expect(box!.width).toBeGreaterThan(960);
    expect(box!.width).toBeLessThanOrEqual(1400);
    expect(box!.height).toBeLessThanOrEqual(800);
    expect(box!.height / box!.width).toBeCloseTo(540 / 960);
  });

  it("leaves a hidden pane untouched", () => {
    expect(containedSlideBox(0, 900, 1280, 720)).toBeNull();
  });

  it("rewrites a rendered pptx and ppt slide into the pane and keeps the page number", () => {
    const rootNode = document.createElement("div");
    rootNode.innerHTML = `
      <div class="ofv-pptx-viewer">
        <div data-slide-index="0" style="width: fit-content; margin: 0 auto 20px;">
          <div style="width: 1280px; height: 720px; overflow: hidden;">
            <div style="width: 1280px; height: 720px; transform: scale(1);"></div>
          </div>
        </div>
      </div>
      <div class="ofv-ppt-binary-viewer" style="--ofv-ppt-aspect: 960 / 540">
        <article class="ofv-ppt-binary-slide" style="width: 960px;">
          <span class="ofv-ppt-binary-slide-number">2</span>
        </article>
      </div>
    `;
    fitOfficeSlides(rootNode, 0, 0);
    expect(rootNode.querySelector<HTMLElement>("[data-slide-index] > div")!.style.width).toBe("1280px");

    fitOfficeSlides(rootNode, 800, 400);
    const display = rootNode.querySelector<HTMLElement>("[data-slide-index] > div")!;
    const natural = display.firstElementChild as HTMLElement;
    expect(parseFloat(display.style.width)).toBeCloseTo(1280 * (400 / 720));
    expect(parseFloat(display.style.height)).toBeCloseTo(400);
    expect(natural.style.transform).toBe(`scale(${(1280 * (400 / 720)) / 1280})`);
    const slidePage = rootNode.querySelector<HTMLElement>("[data-slide-index]")!;
    expect(slidePage.style.margin).toBe("0px");
    expect(slidePage.style.height).toBe("400px");
    expect(slidePage.style.alignItems).toBe("center");
    expect(slidePage.style.overflow).toBe("hidden");

    fitOfficeSlides(rootNode, 1400, 800);
    const binary = rootNode.querySelector<HTMLElement>(".ofv-ppt-binary-slide")!;
    expect(parseFloat(binary.style.width)).toBeGreaterThan(960);
    expect(parseFloat(binary.style.height) / parseFloat(binary.style.width)).toBeCloseTo(540 / 960);
    expect(binary.querySelector(".ofv-ppt-binary-slide-number")?.textContent).toBe("2");

    fitOfficeSlides(rootNode, 800, 400);
    expect(parseFloat(display.style.height)).toBeCloseTo(400);
    expect(natural.style.width).toBe("1280px");
  });

  it("turns a filewisely pptx scale into zoom so the text stays in the page", () => {
    const rootNode = document.createElement("div");
    rootNode.innerHTML = `
      <div class="filewisely-pptx">
        <div data-slide-index="0" style="width: fit-content;">
          <div style="width: 800px; height: 450px; overflow: hidden;">
            <div style="width: 1280px; height: 720px; transform: scale(0.625); overflow: hidden;">
              <span>标题</span>
            </div>
          </div>
        </div>
      </div>
    `;
    fitOfficeSlides(rootNode, 800, 400);
    const text = rootNode.querySelector("span");
    const natural = text?.parentElement as HTMLElement;
    const page = rootNode.querySelector<HTMLElement>("[data-slide-index]")!;
    expect(text?.textContent).toBe("标题");
    expect(natural.style.transform).toBe("none");
    expect(natural.style.zoom).toBe("0.625");
    expect(page.style.overflow).toBe("");
    expect(parseFloat(natural.style.width)).toBe(1280);
  });
});
