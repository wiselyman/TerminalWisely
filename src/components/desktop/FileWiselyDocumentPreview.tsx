import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DesktopTarget } from "../../lib/desktopTarget";
import { desktopTargetKey } from "../../lib/desktopTarget";
import { extensionOfPath, previewKindFromExtension } from "../../lib/fileType";
import { officePackageKind } from "../../lib/officePackage";
import { previewByteCacheKey } from "../../lib/previewByteCache";
import { readingSurfaceForPath } from "../../lib/readingProgress";
import { KindleBookLoader } from "../preview/KindleBookPreview";
import { OfficePackagePreview } from "../preview/OfficePackagePreview";
import { OfvReadonlyPreview } from "../preview/OfvReadonlyPreview";
import { usePreviewBytes } from "../preview/usePreviewBytes";
import { ReadingMemory } from "../preview/ReadingMemory";
import { useOfficeSlideContain } from "./useOfficeSlideContain";

export function FileWiselyDocumentPreview({
  target,
  path,
  remote,
  shown = true,
}: {
  target: DesktopTarget;
  path: string;
  remote: { loading: boolean; error: string | null; cachePath: string | null } | null;
  shown?: boolean;
}) {
  const { t } = useTranslation("tools");
  const extension = extensionOfPath(path);
  const kind = previewKindFromExtension(extension);
  const kindle = kind === "book" && extension !== "epub";
  const surface = readingSurfaceForPath(path);
  const packageKind = officePackageKind(extension);
  const frameRef = useRef<HTMLDivElement>(null);
  useOfficeSlideContain(frameRef, shown && surface === "slides" && packageKind === "slides");
  const fileName = path.split(/[/\\]/).pop() ?? path;
  const sourcePath = target.kind === "local" ? path : remote?.cachePath ?? null;
  const cacheKey = previewByteCacheKey(desktopTargetKey(target), path);
  const needsBytes = !kindle && packageKind !== "unsupported";
  const cached = usePreviewBytes(needsBytes ? cacheKey : null, needsBytes ? sourcePath : null);
  if (!shown) return null;

  const testId = extension === "pdf"
    ? "filewisely-native-pdf"
    : extension === "epub"
      ? "filewisely-epub-preview"
      : kindle
        ? "filewisely-book-preview"
        : surface === "word" || surface === "slides" || surface === "sheet"
          ? "filewisely-office-preview"
          : "filewisely-image-preview";
  const frameClass = extension === "pdf" ? "filewisely-native-pdf" : kindle ? "filewisely-book" : "filewisely-image-preview";
  const className = [
    frameClass,
    surface === "slides" ? "filewisely-slides" : "",
    packageKind === "word" ? "filewisely-word-frame" : "",
    packageKind === "sheet" ? "filewisely-sheet-frame" : "",
  ].filter(Boolean).join(" ");

  let body: ReactNode;
  if (packageKind === "unsupported") body = <div className="empty-state" role="status">{t("fileWisely.unsupportedPreview")}</div>;
  else if (target.kind !== "local" && remote?.loading && !cached.bytes) body = <div className="empty-state" role="status">{t("fileWisely.loadingPreview")}</div>;
  else if (target.kind !== "local" && remote?.error && !cached.bytes) body = <div className="empty-state" role="alert">{remote.error}</div>;
  else if (kindle) body = <KindleBookLoader sourcePath={sourcePath} documentPath={path} hostKey={desktopTargetKey(target)} />;
  else if (!sourcePath) body = <div className="empty-state" role="status">{t("fileWisely.waitingPreview")}</div>;
  else if (!cached.bytes) body = cached.error
    ? <div className="empty-state" role="alert">{cached.error}</div>
    : <div className="empty-state" role="status">{t("fileWisely.loadingPreview")}</div>;
  else if (packageKind === "word" || packageKind === "slides" || packageKind === "sheet") {
    body = <OfficePackagePreview cacheKey={cacheKey} bytes={cached.bytes} kind={packageKind} />;
  } else body = <OfvReadonlyPreview path={sourcePath} fileName={fileName} bytes={cached.bytes} />;

  const frame = <div ref={frameRef} className={className} data-testid={testId}>{body}</div>;
  if (kindle || !surface) return frame;
  return <ReadingMemory hostKey={desktopTargetKey(target)} path={path} surface={surface}>{frame}</ReadingMemory>;
}
