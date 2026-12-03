import { useEffect, useRef, type ReactNode } from "react";
import { previewByteCacheKey } from "../../lib/previewByteCache";
import { flushReadingProgress, readStoredReadingProgress, scheduleReadingProgress, type ReadingSurface } from "../../lib/readingProgress";
import { applyReadingPlace, captureReadingPlace } from "../../lib/readingProgressView";
import {
  applyPreviewScroll,
  capturePreviewScroll,
  rememberPreviewScroll,
  takePreviewScroll,
} from "../../lib/previewScrollMemory";

export function ReadingMemory({
  hostKey,
  path,
  surface,
  children,
}: {
  hostKey: string;
  path: string;
  surface: ReadingSurface | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || !surface) return undefined;
    const cacheKey = previewByteCacheKey(hostKey, path);
    const sessionScroll = takePreviewScroll(cacheKey);
    const saved = readStoredReadingProgress(localStorage, hostKey, path);
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      const fromSession = Boolean(sessionScroll && applyPreviewScroll(root, sessionScroll));
      const restored = fromSession
        || Boolean(saved && saved.surface === surface && applyReadingPlace(root, saved));
      if (restored || attempts > 20) window.clearInterval(timer);
    }, 150);
    let touched = false;
    const onActivity = () => {
      touched = true;
      const place = captureReadingPlace(root, surface);
      if (place) scheduleReadingProgress(localStorage, hostKey, path, place);
      const scroll = capturePreviewScroll(root);
      if (scroll) rememberPreviewScroll(cacheKey, scroll);
    };
    root.addEventListener("scroll", onActivity, true);
    root.addEventListener("click", onActivity);
    root.addEventListener("change", onActivity);
    return () => {
      window.clearInterval(timer);
      root.removeEventListener("scroll", onActivity, true);
      root.removeEventListener("click", onActivity);
      root.removeEventListener("change", onActivity);
      const scroll = capturePreviewScroll(root);
      if (scroll) rememberPreviewScroll(cacheKey, scroll);
      if (!touched) return;
      const place = captureReadingPlace(root, surface);
      if (place) flushReadingProgress(localStorage, hostKey, path, place);
    };
  }, [hostKey, path, surface]);

  return <div ref={ref} className="filewisely-reading-memory">{children}</div>;
}
