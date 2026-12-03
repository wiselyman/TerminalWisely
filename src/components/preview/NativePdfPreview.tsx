import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { convertFileSrc } from "@tauri-apps/api/core";
import { selectPdfSrcMode } from "../../lib/pdfSrcMode";
import { peekPreviewPdfUrl, retainPreviewPdfUrl } from "../../lib/previewPdfUrl";
import { PdfOpeningStatus } from "./PdfOpeningStatus";

interface NativePdfPreviewProps {
  path?: string | null;
  fileName: string;
  cacheKey?: string | null;
  /** Warm a retained blob for remounts; first paint prefers `path` when present. */
  bytes?: ArrayBuffer | null;
  onEngineReady?: () => void;
}

/**
 * Native PDF engine. First paint is always the opening status; src is resolved in
 * useEffect so convertFileSrc / blob work cannot block the click frame.
 */
export function NativePdfPreview({ path, fileName, cacheKey, bytes, onEngineReady }: NativePdfPreviewProps) {
  const { t } = useTranslation("preview");
  const pathLockRef = useRef(false);
  const srcRef = useRef<string | null>(null);
  const ephemeralRef = useRef<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [engineReady, setEngineReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (cacheKey && bytes) {
      try {
        retainPreviewPdfUrl(cacheKey, bytes);
      } catch {
        /* Retention is best-effort. */
      }
    }

    const mode = selectPdfSrcMode({
      hasPath: Boolean(path),
      hasRetainedUrl: Boolean(cacheKey && peekPreviewPdfUrl(cacheKey)),
      hasBytes: Boolean(bytes),
      pathPaintLocked: pathLockRef.current,
    });

    let next: string | null = null;
    let ephemeral: string | null = null;
    try {
      if (mode === "path" && path) {
        pathLockRef.current = true;
        next = convertFileSrc(path);
      } else if (mode === "retained" && cacheKey) {
        next = peekPreviewPdfUrl(cacheKey);
      } else if (mode === "bytes" && bytes) {
        if (cacheKey) next = retainPreviewPdfUrl(cacheKey, bytes);
        else {
          ephemeral = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
          next = ephemeral;
        }
      }
    } catch (err) {
      if (!cancelled) {
        setSrc(null);
        srcRef.current = null;
        setEngineReady(false);
        setError(err instanceof Error ? err.message : String(err));
      }
      return () => {
        cancelled = true;
        if (ephemeral) URL.revokeObjectURL(ephemeral);
      };
    }

    if (ephemeralRef.current && ephemeralRef.current !== ephemeral) {
      URL.revokeObjectURL(ephemeralRef.current);
    }
    ephemeralRef.current = ephemeral;

    if (!cancelled) {
      if (next !== srcRef.current) {
        srcRef.current = next;
        setEngineReady(false);
        setSrc(next);
      }
      setError(next ? null : t("loadingPreview"));
    }

    return () => {
      cancelled = true;
    };
  }, [bytes, cacheKey, path, t]);

  useEffect(() => () => {
    if (ephemeralRef.current) {
      URL.revokeObjectURL(ephemeralRef.current);
      ephemeralRef.current = null;
    }
  }, []);

  if (error) {
    return <div className="preview-empty">{error}</div>;
  }

  if (!src) {
    return <PdfOpeningStatus label={t("openingPdf")} />;
  }

  return (
    <div className="filewisely-pdf-stage">
      {!engineReady ? (
        <div className="filewisely-pdf-opening-overlay">
          <PdfOpeningStatus label={t("openingPdf")} />
        </div>
      ) : null}
      <iframe
        className="preview-native-pdf"
        src={src}
        title={fileName}
        data-testid="preview-native-pdf"
        onLoad={() => {
          setEngineReady(true);
          onEngineReady?.();
        }}
      />
    </div>
  );
}
