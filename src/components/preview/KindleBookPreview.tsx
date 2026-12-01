import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { readKindleBook } from "../../lib/kindleBook";
import { readLocalBytes } from "../../lib/localFsApi";
import { flushReadingProgress, readStoredReadingProgress, scheduleReadingProgress } from "../../lib/readingProgress";

export function KindleBookLoader({
  sourcePath,
  documentPath,
  hostKey,
}: {
  sourcePath: string | null;
  documentPath: string;
  hostKey: string;
}) {
  const { t } = useTranslation("tools");
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sourcePath) return undefined;
    let cancel = false;
    setBytes(null);
    setError(null);
    readLocalBytes(sourcePath).then((next) => {
      if (!cancel) setBytes(next);
    }).catch((err: unknown) => {
      if (!cancel) setError(err instanceof Error ? err.message : String(err));
    });
    return () => {
      cancel = true;
    };
  }, [sourcePath]);

  if (!sourcePath) return <div className="empty-state" role="status">{t("fileWisely.waitingPreview")}</div>;
  if (error) return <div className="empty-state" role="alert">{error}</div>;
  if (!bytes) return <div className="empty-state" role="status">{t("fileWisely.loadingPreview")}</div>;
  return <KindleBookView key={documentPath} bytes={bytes} path={documentPath} hostKey={hostKey} />;
}

function KindleBookView({ bytes, path, hostKey }: { bytes: Uint8Array; path: string; hostKey: string }) {
  const { t } = useTranslation("tools");
  const book = useMemo(() => readKindleBook(bytes), [bytes]);
  const saved = readStoredReadingProgress(localStorage, hostKey, path);
  const [chapter, setChapter] = useState(saved?.surface === "book" ? saved.chapter : 0);

  useEffect(() => {
    if (book.status !== "chapters") return undefined;
    const index = Math.min(chapter, book.chapters.length - 1);
    scheduleReadingProgress(localStorage, hostKey, path, { surface: "book", chapter: index });
    return () => flushReadingProgress(localStorage, hostKey, path, { surface: "book", chapter: index });
  }, [book, chapter, hostKey, path]);

  if (book.status === "locked") return <div className="empty-state" role="alert" data-testid="filewisely-book-locked">{t("fileWisely.bookLocked")}</div>;
  if (book.status !== "chapters") return <div className="empty-state" role="status">{t("fileWisely.unsupportedPreview")}</div>;
  const index = Math.min(chapter, book.chapters.length - 1);
  const current = book.chapters[index] ?? book.chapters[0];
  if (!current) return <div className="empty-state" role="status">{t("fileWisely.unsupportedPreview")}</div>;
  return (
    <>
      <div className="filewisely-book-nav">
        <button type="button" data-testid="filewisely-book-previous" disabled={index === 0} onClick={() => setChapter(index - 1)}>{t("fileWisely.bookPrevious")}</button>
        <span>{current.title}</span>
        <button type="button" data-testid="filewisely-book-next" disabled={index >= book.chapters.length - 1} onClick={() => setChapter(index + 1)}>{t("fileWisely.bookNext")}</button>
      </div>
      <div className="filewisely-book-chapter" data-testid="filewisely-book-chapter" dangerouslySetInnerHTML={{ __html: current.html }} />
    </>
  );
}
