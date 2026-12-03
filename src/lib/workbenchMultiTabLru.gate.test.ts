/** @vitest-environment jsdom */
/**
 * Workbench multi-tab LRU gate (≥20 mixed tabs).
 * Asserts: only the active viewer stays mounted; surfaces are destroyed (not parked);
 * retained bytes stay within the default 4-entry / 128MiB budget after opening 20 large docs.
 */
import { createElement, useEffect, useLayoutEffect, useRef, useState } from "react";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FileWiselyKeptPreviews } from "../components/desktop/FileWiselyKeptPreviews";
import {
  configurePreviewByteCacheForTests,
  destroyPreviewSurface,
  loadPreviewBytes,
  peekPreviewBytes,
  pinPreviewKey,
  previewByteCacheKey,
  previewByteCacheStatsForTests,
  resetPreviewByteCacheForTests,
  unpinPreviewKey,
} from "./previewByteCache";

const TAB_COUNT = 20;
const DOC_BYTES = 6 * 1024 * 1024; // 6 MiB each → 20 docs ≈ 120 MiB if never evicted
const paths = Array.from({ length: TAB_COUNT }, (_, i) => {
  const ext = i % 4 === 0 ? "pdf" : i % 4 === 1 ? "docx" : i % 4 === 2 ? "xlsx" : "pptx";
  return `/docs/gate-${i}.${ext}`;
});

let root: Root | null = null;
let host: HTMLDivElement | null = null;
let reads = 0;
let liveSurfaces = 0;
let destroyCount = 0;

function HeavyPreview({ path }: { path: string }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const key = previewByteCacheKey("local", path);

  useEffect(() => {
    let cancel = false;
    pinPreviewKey(key);
    void loadPreviewBytes(key, async () => {
      reads += 1;
      return new Uint8Array(DOC_BYTES).buffer;
    }).then(() => {
      if (!cancel) setReady(true);
    });
    return () => {
      cancel = true;
      unpinPreviewKey(key);
    };
  }, [key, path]);

  useLayoutEffect(() => {
    const mount = mountRef.current;
    if (!mount || !ready) return undefined;
    const surface = document.createElement("div");
    surface.className = "filewisely-office-surface gate-surface";
    surface.dataset.path = path;
    surface.textContent = "rendered";
    mount.replaceChildren(surface);
    liveSurfaces += 1;
    return () => {
      destroyPreviewSurface(surface);
      liveSurfaces -= 1;
      destroyCount += 1;
    };
  }, [path, ready]);

  return createElement("div", { "data-office": path, "data-ready": ready ? "1" : "0" },
    createElement("div", { ref: mountRef }),
  );
}

async function show(activePath: string) {
  act(() => {
    root?.render(createElement(FileWiselyKeptPreviews, {
      paths,
      activePath,
      showPreviews: true,
      renderPath: (path: string) => createElement(HeavyPreview, { path }),
    }));
  });
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  reads = 0;
  liveSurfaces = 0;
  destroyCount = 0;
  resetPreviewByteCacheForTests();
});

describe("Workbench multi-tab LRU gate", () => {
  it("keeps a single mounted viewer across 20 tabs and caps retained bytes under budget", async () => {
    configurePreviewByteCacheForTests({
      maxEntries: 4,
      maxBytes: 128 * 1024 * 1024,
    });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    const heapBefore = process.memoryUsage().heapUsed;

    for (const path of paths) {
      await show(path);
      expect(host.querySelectorAll("[data-office]")).toHaveLength(1);
      expect(host.querySelector(`[data-office="${path}"]`)).not.toBeNull();
      expect(liveSurfaces).toBeLessThanOrEqual(1);
      expect(document.querySelectorAll(".gate-surface")).toHaveLength(1);
    }

    const stats = previewByteCacheStatsForTests();
    expect(stats.entries).toBeLessThanOrEqual(stats.maxEntries);
    expect(stats.bytes).toBeLessThanOrEqual(stats.maxBytes);
    // Without LRU, 20 × 6MiB would be ~120MiB retained; budget must cut that down.
    expect(stats.bytes).toBeLessThanOrEqual(4 * DOC_BYTES);
    expect(stats.entries).toBe(4);
    expect(destroyCount).toBeGreaterThanOrEqual(TAB_COUNT - 1);

    // Oldest tabs are cold; the last four stay hot.
    expect(peekPreviewBytes(previewByteCacheKey("local", paths[0]))).toBeNull();
    expect(peekPreviewBytes(previewByteCacheKey("local", paths[TAB_COUNT - 1]))).not.toBeNull();

    const heapAfter = process.memoryUsage().heapUsed;
    const retainedMiB = stats.bytes / (1024 * 1024);
    const heapDeltaMiB = (heapAfter - heapBefore) / (1024 * 1024);
    // eslint-disable-next-line no-console
    console.log(
      `[workbench-lru-gate] tabs=${TAB_COUNT} docMiB=${DOC_BYTES / (1024 * 1024)} `
      + `retainedEntries=${stats.entries} retainedMiB=${retainedMiB.toFixed(1)} `
      + `heapDeltaMiB=${heapDeltaMiB.toFixed(1)} destroys=${destroyCount} reads=${reads}`,
    );

    expect(reads).toBe(TAB_COUNT);
  }, 30_000);
});
