import { afterEach, describe, expect, it, vi } from "vitest";
import {
  flushReadingProgress,
  readStoredReadingProgress,
  readingSurfaceForPath,
  scheduleReadingProgress,
  writeStoredReadingProgress,
  type ReadingStorage,
} from "./readingProgress";

function memory(): ReadingStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe("reading progress", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps a document position on the current host only", () => {
    const storage = memory();
    writeStoredReadingProgress(storage, "local", "/books/guide.epub", { surface: "book", chapter: 2 });
    writeStoredReadingProgress(storage, "ssh:5060", "/docs/notes.docx", { surface: "word", ratio: 0.4 });
    expect(readStoredReadingProgress(storage, "local", "/books/guide.epub")).toEqual({ surface: "book", chapter: 2 });
    expect(readStoredReadingProgress(storage, "ssh:5060", "/books/guide.epub")).toBeNull();
    expect(readStoredReadingProgress(storage, "ssh:5060", "/docs/notes.docx")).toEqual({ surface: "word", ratio: 0.4 });
    expect(readingSurfaceForPath("/docs/deck.pptx")).toBe("slides");
    expect(readingSurfaceForPath("/docs/sheet.xlsx")).toBe("sheet");
    expect(readingSurfaceForPath("/docs/manual.pdf")).toBe("pdf");
    expect(readingSurfaceForPath("/img/photo.png")).toBeNull();
  });

  it("writes after a short pause and immediately when the document closes", () => {
    vi.useFakeTimers();
    const storage = memory();
    scheduleReadingProgress(storage, "local", "/docs/manual.pdf", { surface: "pdf", page: 4 });
    expect(readStoredReadingProgress(storage, "local", "/docs/manual.pdf")).toBeNull();
    vi.advanceTimersByTime(500);
    expect(readStoredReadingProgress(storage, "local", "/docs/manual.pdf")).toEqual({ surface: "pdf", page: 4 });
    scheduleReadingProgress(storage, "local", "/docs/deck.pptx", { surface: "slides", slide: 3 });
    flushReadingProgress(storage, "local", "/docs/deck.pptx", { surface: "slides", slide: 3 });
    expect(readStoredReadingProgress(storage, "local", "/docs/deck.pptx")).toEqual({ surface: "slides", slide: 3 });
  });
});
