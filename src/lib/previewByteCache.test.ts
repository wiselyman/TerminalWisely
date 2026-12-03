/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import {
  closePreviewSession,
  configurePreviewByteCacheForTests,
  destroyPreviewSurface,
  loadPreviewBytes,
  peekPreviewBytes,
  pinPreviewKey,
  previewByteCacheKey,
  resetPreviewByteCacheForTests,
  unpinPreviewKey,
} from "./previewByteCache";

afterEach(() => {
  resetPreviewByteCacheForTests();
});

describe("preview byte cache", () => {
  it("reads a document once and keeps the bytes off the remote disk", async () => {
    const key = previewByteCacheKey("ssh:1", "/docs/manual.pdf");
    expect(key).not.toBe(previewByteCacheKey("ssh:2", "/docs/manual.pdf"));
    let reads = 0;
    const first = await loadPreviewBytes(key, async () => {
      reads += 1;
      return new Uint8Array([7, 8, 9]).buffer;
    });
    const second = await loadPreviewBytes(key, async () => {
      reads += 1;
      return new Uint8Array([1]).buffer;
    });
    expect(reads).toBe(1);
    expect(new Uint8Array(second)).toEqual(new Uint8Array(first));
    expect(peekPreviewBytes(key)).toBe(second);
    closePreviewSession(key);
    expect(peekPreviewBytes(key)).toBeNull();
  });

  it("destroys a viewer surface instead of parking it for reuse", () => {
    const node = document.createElement("div");
    let destroyed = 0;
    node.addEventListener("filewisely-office-destroy", () => {
      destroyed += 1;
    });
    document.body.append(node);
    destroyPreviewSurface(node);
    expect(document.body.contains(node)).toBe(false);
    expect(destroyed).toBe(1);
  });

  it("evicts the coldest unpinned entry when the entry budget is exceeded", async () => {
    configurePreviewByteCacheForTests({ maxEntries: 2, maxBytes: 1024 * 1024 });
    const a = previewByteCacheKey("local", "/a.pdf");
    const b = previewByteCacheKey("local", "/b.pdf");
    const c = previewByteCacheKey("local", "/c.pdf");
    await loadPreviewBytes(a, async () => new Uint8Array([1]).buffer);
    await loadPreviewBytes(b, async () => new Uint8Array([2]).buffer);
    await loadPreviewBytes(c, async () => new Uint8Array([3]).buffer);
    expect(peekPreviewBytes(a)).toBeNull();
    expect(peekPreviewBytes(b)).not.toBeNull();
    expect(peekPreviewBytes(c)).not.toBeNull();
  });

  it("evicts by byte budget and never evicts the pinned active key", async () => {
    configurePreviewByteCacheForTests({ maxEntries: 8, maxBytes: 7 });
    const hot = previewByteCacheKey("local", "/hot.bin");
    const cold = previewByteCacheKey("local", "/cold.bin");
    pinPreviewKey(hot);
    await loadPreviewBytes(hot, async () => new Uint8Array([1, 2, 3, 4]).buffer);
    await loadPreviewBytes(cold, async () => new Uint8Array([5, 6, 7, 8]).buffer);
    expect(peekPreviewBytes(hot)).not.toBeNull();
    expect(peekPreviewBytes(cold)).toBeNull();
    unpinPreviewKey(hot);
    closePreviewSession(hot);
    expect(peekPreviewBytes(hot)).toBeNull();
  });

  it("treats a cache hit as a touch so a reread keeps that key warmer", async () => {
    configurePreviewByteCacheForTests({ maxEntries: 2, maxBytes: 1024 * 1024 });
    const a = previewByteCacheKey("ssh:9", "/a.xlsx");
    const b = previewByteCacheKey("ssh:9", "/b.xlsx");
    const c = previewByteCacheKey("ssh:9", "/c.xlsx");
    await loadPreviewBytes(a, async () => new Uint8Array([1]).buffer);
    await loadPreviewBytes(b, async () => new Uint8Array([2]).buffer);
    await loadPreviewBytes(a, async () => new Uint8Array([9]).buffer);
    await loadPreviewBytes(c, async () => new Uint8Array([3]).buffer);
    expect(peekPreviewBytes(a)).not.toBeNull();
    expect(peekPreviewBytes(b)).toBeNull();
    expect(peekPreviewBytes(c)).not.toBeNull();
  });
});
