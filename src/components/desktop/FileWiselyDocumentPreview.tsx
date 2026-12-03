import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DesktopTarget } from "../../lib/desktopTarget";
import { desktopTargetKey } from "../../lib/desktopTarget";
import { extensionOfPath, previewKindFromExtension } from "../../lib/fileType";
import { fileWiselyRemotePreviewStatus } from "../../lib/fileWiselyRemotePreview";
import { isBinaryPreviewTooLarge } from "../../lib/fileWiselyPreviewLimit";
import { officePackageKind } from "../../lib/officePackage";
import { previewByteCacheKey } from "../../lib/previewByteCache";
import { readingSurfaceForPath } from "../../lib/readingProgress";
import { KindleBookLoader } from "../preview/KindleBookPreview";
import { NativePdfPreview } from "../preview/NativePdfPreview";
import { OfficePackagePreview } from "../preview/OfficePackagePreview";
import { OfvReadonlyPreview } from "../preview/OfvReadonlyPreview";
import { PdfOpeningStatus } from "../preview/PdfOpeningStatus";
import { usePreviewBytes } from "../preview/usePreviewBytes";
import { ReadingMemory } from "../preview/ReadingMemory";
import { useOfficeSlideContain } from "./useOfficeSlideContain";

export function FileWiselyDocumentPreview({
  target,
  path,
  remote,
  sizeBytes = null,
  shown = true,
  onPdfEngineReady,
}: {
  target: DesktopTarget;
  path: string;
  remote: { loading: boolean; error: string | null; cachePath: string | null } | null;
  sizeBytes?: number | null;
  shown?: boolean;
  onPdfEngineReady?: () => void;
}) {
  const { t } = useTranslation("tools");
  const { t: tp } = useTranslation("preview");
  const { t: te } = useTranslation("errors");
  const extension = extensionOfPath(path);
  const kind = previewKindFromExtension(extension);
  const kindle = kind === "book" && extension !== "epub";
  const isPdf = extension === "pdf";
  const surface = readingSurfaceForPath(path);
  const packageKind = officePackageKind(extension);
  const frameRef = useRef<HTMLDivElement>(null);
  useOfficeSlideContain(frameRef, shown && surface === "slides" && packageKind === "slides");
  const fileName = path.split(/[/\\]/).pop() ?? path;
  const sourcePath = target.kind === "local" ? path : remote?.cachePath ?? null;
  const cacheKey = previewByteCacheKey(desktopTargetKey(target), path);
  // Office must have bytes. PDF warms a retained URL. Zip/image/epub paint from path via OFV.
  const officeNeedsBytes = packageKind === "word" || packageKind === "slides" || packageKind === "sheet";
  const loadBytes = officeNeedsBytes || isPdf;
  const cached = usePreviewBytes(loadBytes ? cacheKey : null, loadBytes ? sourcePath : null);
  if (!shown && !isPdf) return null;

  const testId = isPdf
    ? "filewisely-native-pdf"
    : extension === "epub"
      ? "filewisely-epub-preview"
      : kindle
        ? "filewisely-book-preview"
        : surface === "word" || surface === "slides" || surface === "sheet"
          ? "filewisely-office-preview"
          : "filewisely-image-preview";
  const frameClass = isPdf ? "filewisely-native-pdf" : kindle ? "filewisely-book" : "filewisely-image-preview";
  const className = [
    frameClass,
    surface === "slides" ? "filewisely-slides" : "",
    packageKind === "word" ? "filewisely-word-frame" : "",
    packageKind === "sheet" ? "filewisely-sheet-frame" : "",
  ].filter(Boolean).join(" ");

  let body: ReactNode;
  if (packageKind === "unsupported") body = <div className="empty-state" role="status">{t("fileWisely.unsupportedPreview")}</div>;
  else if (isBinaryPreviewTooLarge(path, sizeBytes)) body = <div className="empty-state" role="alert">{te("ERR_PREVIEW_TOO_LARGE")}</div>;
  else if (target.kind !== "local" && remote?.error && !cached.bytes && !sourcePath) body = <div className="empty-state" role="alert">{remote.error}</div>;
  else if (kindle) body = <KindleBookLoader sourcePath={sourcePath} documentPath={path} hostKey={desktopTargetKey(target)} />;
  else if (isPdf) {
    if (!sourcePath && !cached.bytes) {
      body = <PdfOpeningStatus label={tp("openingPdf")} />;
    } else {
      body = (
        <NativePdfPreview
          path={sourcePath}
          fileName={fileName}
          cacheKey={cacheKey}
          bytes={cached.bytes}
          onEngineReady={onPdfEngineReady}
        />
      );
    }
  } else if (target.kind !== "local" && !sourcePath) {
    const remoteStatus = fileWiselyRemotePreviewStatus(remote);
    body = remoteStatus === "error" && remote?.error
      ? <div className="empty-state" role="alert">{remote.error}</div>
      : <PdfOpeningStatus label={t("fileWisely.loadingPreview")} />;
  } else if (!sourcePath) {
    body = <PdfOpeningStatus label={t("fileWisely.loadingPreview")} />;
  } else if (officeNeedsBytes && !cached.bytes) {
    body = cached.error
      ? <div className="empty-state" role="alert">{cached.error}</div>
      : <PdfOpeningStatus label={t("fileWisely.loadingPreview")} />;
  } else if (officeNeedsBytes && cached.bytes && (packageKind === "word" || packageKind === "slides" || packageKind === "sheet")) {
    body = <OfficePackagePreview cacheKey={cacheKey} bytes={cached.bytes} kind={packageKind} />;
  } else {
    body = <OfvReadonlyPreview path={sourcePath} fileName={fileName} bytes={cached.bytes ?? undefined} />;
  }

  const frame = <div ref={frameRef} className={className} data-testid={testId}>{body}</div>;
  if (kindle || !surface) return frame;
  return <ReadingMemory hostKey={desktopTargetKey(target)} path={path} surface={surface}>{frame}</ReadingMemory>;
}
