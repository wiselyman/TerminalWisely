import { useLayoutEffect, useRef, useState } from "react";
import { applyWordPageZoom, type OfficePackageKind } from "../../lib/officePackage";
import { renderOfficeSurface } from "../../lib/officeRender";
import { parkPreviewNode, takeParkedPreviewNode } from "../../lib/previewByteCache";

/** Renders one OOXML package. Leaving the tab parks the node outside the document. */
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
    const parked = takeParkedPreviewNode(cacheKey);
    const surface = parked ?? document.createElement("div");
    if (!parked) surface.className = "filewisely-office-surface";
    host.replaceChildren(surface);
    let alive = true;
    if (!parked) {
      void renderOfficeSurface(surface, bytes, kind).then(() => {
        if (alive) fit();
      }).catch((error: unknown) => {
        if (alive) setFailed(error instanceof Error ? error.message : String(error));
      });
    } else {
      fit();
    }
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    resize?.observe(host);
    return () => {
      alive = false;
      resize?.disconnect();
      parkPreviewNode(cacheKey, surface);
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
