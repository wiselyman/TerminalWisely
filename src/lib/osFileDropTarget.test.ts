/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import { dragDropClientPoint, resolveOsFileDropTarget } from "./osFileDropTarget";

describe("dragDropClientPoint", () => {
  it("keeps macOS AppKit points as CSS pixels", () => {
    expect(dragDropClientPoint({ x: 700, y: 420 }, 2, "macos")).toEqual({
      x: 700,
      y: 420,
    });
  });

  it("converts Windows physical pixels with the scale factor", () => {
    expect(dragDropClientPoint({ x: 1400, y: 840 }, 2, "windows")).toEqual({
      x: 700,
      y: 420,
    });
  });
});

describe("resolveOsFileDropTarget", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("returns ssh files target when point hits Files contents", () => {
    document.body.innerHTML = `
      <div data-testid="host-file-manager-panel" data-os-drop-surface="ssh" data-os-drop-session="sess-1">
        <div data-testid="local-fs-contents" style="width:100px;height:100px"></div>
      </div>
    `;
    const contents = document.querySelector<HTMLElement>(
      '[data-testid="local-fs-contents"]',
    )!;
    const rect = { left: 10, top: 10, width: 100, height: 100, right: 110, bottom: 110 };
    contents.getBoundingClientRect = () => rect as DOMRect;
    const prev = document.elementFromPoint;
    document.elementFromPoint = () => contents;

    expect(resolveOsFileDropTarget(50, 50)).toEqual({
      surface: "ssh",
      sessionId: "sess-1",
    });

    document.elementFromPoint = prev;
  });

  it("returns null when point hits Terminal", () => {
    document.body.innerHTML = `
      <div data-testid="terminal-view" class="active">
        <div class="terminal-view-inner" style="width:100px;height:100px"></div>
      </div>
      <div data-testid="host-file-manager-panel" data-os-drop-surface="ssh" data-os-drop-session="sess-1">
        <div data-testid="local-fs-contents"></div>
      </div>
    `;
    const term = document.querySelector<HTMLElement>(".terminal-view-inner")!;
    const prev = document.elementFromPoint;
    document.elementFromPoint = () => term;

    expect(resolveOsFileDropTarget(20, 20)).toBeNull();

    document.elementFromPoint = prev;
  });

  it("returns local files target when point hits local Files", () => {
    document.body.innerHTML = `
      <div data-testid="host-file-manager-panel" data-os-drop-surface="local">
        <div data-testid="local-fs-contents"></div>
      </div>
    `;
    const contents = document.querySelector<HTMLElement>(
      '[data-testid="local-fs-contents"]',
    )!;
    const prev = document.elementFromPoint;
    document.elementFromPoint = () => contents;

    expect(resolveOsFileDropTarget(1, 1)).toEqual({ surface: "local" });

    document.elementFromPoint = prev;
  });
});
