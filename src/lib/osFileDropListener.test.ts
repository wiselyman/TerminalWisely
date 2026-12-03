/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type MockDragDropPayload =
  | { type: "enter"; paths: string[]; position: { x: number; y: number } }
  | { type: "over"; position: { x: number; y: number } }
  | { type: "drop"; paths: string[]; position: { x: number; y: number } }
  | { type: "leave" };

type MockDragDropHandler = (event: {
  payload: MockDragDropPayload;
}) => void | Promise<void>;

const mocks = vi.hoisted(() => ({
  webviewHandlers: new Set<MockDragDropHandler>(),
  windowHandlers: new Set<MockDragDropHandler>(),
  scaleFactor: vi.fn<() => Promise<number>>(),
  onScaleChanged: vi.fn<
    (cb: (event: { payload: { scaleFactor: number } }) => void) => Promise<() => void>
  >(),
}));

vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({
    onDragDropEvent: vi.fn(async (handler: MockDragDropHandler) => {
      mocks.webviewHandlers.add(handler);
      return () => {
        mocks.webviewHandlers.delete(handler);
      };
    }),
  }),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    onDragDropEvent: vi.fn(async (handler: MockDragDropHandler) => {
      mocks.windowHandlers.add(handler);
      return () => {
        mocks.windowHandlers.delete(handler);
      };
    }),
    scaleFactor: mocks.scaleFactor,
    onScaleChanged: mocks.onScaleChanged,
  }),
}));

import { startOsFileDropListener } from "./osFileDropListener";

function emitWebviewDragDrop(payload: MockDragDropPayload) {
  for (const handler of [...mocks.webviewHandlers]) {
    void handler({ payload });
  }
}

describe("startOsFileDropListener", () => {
  const prevElementFromPoint = document.elementFromPoint;

  beforeEach(() => {
    mocks.webviewHandlers.clear();
    mocks.windowHandlers.clear();
    mocks.scaleFactor.mockReset().mockResolvedValue(2);
    mocks.onScaleChanged.mockReset().mockResolvedValue(() => {});
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.elementFromPoint = prevElementFromPoint;
  });

  it("subscribes to getCurrentWebview().onDragDropEvent rather than getCurrentWindow()", async () => {
    document.body.innerHTML = `
      <div data-os-drop-surface="ssh" data-os-drop-session="sess-1">
        <div data-testid="local-fs-contents"></div>
      </div>
    `;
    const contents = document.querySelector<HTMLElement>(
      '[data-testid="local-fs-contents"]',
    )!;
    document.elementFromPoint = () => contents;

    const hoverStates: boolean[] = [];
    const drops: Array<{ target: unknown; paths: string[] }> = [];

    const stop = await startOsFileDropListener({
      onHoverChange: (active) => hoverStates.push(active),
      onDrop: (target, paths) => {
        drops.push({ target, paths });
      },
    });

    // Tauri with `unstable` multi-webview routes drag-drop only to Webview/WebviewWindow targets.
    expect(mocks.webviewHandlers.size).toBe(1);
    expect(mocks.windowHandlers.size).toBe(0);

    emitWebviewDragDrop({
      type: "enter",
      paths: ["/Users/demo/SCADA.zip"],
      position: { x: 420, y: 310 },
    });
    emitWebviewDragDrop({
      type: "over",
      position: { x: 425, y: 315 },
    });
    emitWebviewDragDrop({
      type: "drop",
      paths: ["/Users/demo/SCADA.zip"],
      position: { x: 425, y: 315 },
    });

    expect(hoverStates).toEqual([true, false]);
    expect(drops).toEqual([
      {
        target: { surface: "ssh", sessionId: "sess-1" },
        paths: ["/Users/demo/SCADA.zip"],
      },
    ]);

    stop();
    expect(mocks.webviewHandlers.size).toBe(0);
  });

  it("clears hover on leave and ignores drops onto Terminal", async () => {
    document.body.innerHTML = `
      <div data-testid="terminal-view">
        <div class="terminal-view-inner"></div>
      </div>
      <div data-os-drop-surface="ssh" data-os-drop-session="sess-1">
        <div data-testid="local-fs-contents"></div>
      </div>
    `;
    const contents = document.querySelector<HTMLElement>(
      '[data-testid="local-fs-contents"]',
    )!;
    const term = document.querySelector<HTMLElement>(".terminal-view-inner")!;
    document.elementFromPoint = (x) => (x >= 300 ? contents : term);

    const hoverStates: boolean[] = [];
    const onDrop = vi.fn();

    const stop = await startOsFileDropListener({
      onHoverChange: (active) => hoverStates.push(active),
      onDrop,
    });

    emitWebviewDragDrop({
      type: "enter",
      paths: ["/tmp/a.txt"],
      position: { x: 700, y: 200 },
    });
    emitWebviewDragDrop({ type: "leave" });
    emitWebviewDragDrop({
      type: "drop",
      paths: ["/tmp/a.txt"],
      position: { x: 50, y: 200 },
    });

    expect(hoverStates).toEqual([true, false]);
    expect(onDrop).not.toHaveBeenCalled();

    stop();
  });
});
