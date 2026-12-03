import { useLayoutEffect, useRef, useState } from "react";
import { applyWordPageZoom, type OfficePackageKind } from "../../lib/officePackage";
import { renderOfficeSurface } from "../../lib/officeRender";
import { destroyPreviewSurface } from "../../lib/previewByteCache";

/** Renders one OOXML package. Leaving the tab destroys the viewer; bytes stay in the LRU. */
export function OfficePackagePreview({
  cacheKey,
  bytes,
  kind,
}: {
  cacheKey: string;
  bytes: ArrayBuffer;
  kind: Exclude<OfficePackageKind, "unsupported">;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const fit = () => {
      const word = host.querySelector<HTMLElement>(".filewisely-word-scroll");
      if (word) applyWordPageZoom(word, host.clientWidth);
    };
    const surface = document.createElement("div");
    surface.className = "filewisely-office-surface";
    surface.dataset.previewCacheKey = cacheKey;
    host.replaceChildren(surface);
    let alive = true;
    void renderOfficeSurface(surface, bytes, kind).then(() => {
      if (alive) fit();
    }).catch((error: unknown) => {
      if (!alive) return;
      const message = error instanceof Error ? error.message : String(error);
      // WebKit reports missing/stale Vite chunks this way after a rebuild.
      if (/Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module/i.test(message)) {
        const key = "tw-chunk-reload-at";
        const last = Number(sessionStorage.getItem(key) ?? "0");
        if (Date.now() - last >= 10_000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
          return;
        }
      }
      setFailed(message);
    });
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    resize?.observe(host);
    return () => {
      alive = false;
      resize?.disconnect();
      destroyPreviewSurface(surface);
    };
  }, [bytes, cacheKey, kind]);

  const className = kind === "sheet"
    ? "filewisely-office-host filewisely-sheet"
    : kind === "word"
      ? "filewisely-office-host filewisely-word"
      : "filewisely-office-host";
  return (
    <div className={className} data-office-kind={kind}>
      <div ref={hostRef} className="filewisely-office-mount" />
      {failed ? <div className="empty-state" role="alert">{failed}</div> : null}
    </div>
  );
}
