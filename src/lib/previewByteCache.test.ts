/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import {
  closePreviewSession,
  loadPreviewBytes,
  parkPreviewNode,
  peekPreviewBytes,
  previewByteCacheKey,
  resetPreviewByteCacheForTests,
  takeParkedPreviewNode,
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

  it("parks a rendered viewer outside the document", () => {
    const key = previewByteCacheKey("local", "/docs/deck.pptx");
    const node = document.createElement("div");
    node.dataset.office = "/docs/deck.pptx";
    node.textContent = "slide";
    document.body.append(node);
    parkPreviewNode(key, node);
    expect(document.body.contains(node)).toBe(false);
    expect(takeParkedPreviewNode(key)).toBe(node);
    expect(node.textContent).toBe("slide");
    expect(takeParkedPreviewNode(key)).toBeNull();
  });
});
