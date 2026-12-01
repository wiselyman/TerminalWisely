import { useEffect, useState } from "react";
import { readLocalBytes } from "../../lib/localFsApi";
import { loadPreviewBytes, peekPreviewBytes } from "../../lib/previewByteCache";

/** Bytes for a preview. A cache hit is ready on the first render and does not read again. */
export function usePreviewBytes(key: string | null, sourcePath: string | null) {
  const initial = key ? peekPreviewBytes(key) : null;
  const [bytes, setBytes] = useState<ArrayBuffer | null>(initial);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!key || !sourcePath) return undefined;
    const hit = peekPreviewBytes(key);
    if (hit) {
      setBytes(hit);
      setError(null);
      return undefined;
    }
    let cancel = false;
    setBytes(null);
    setError(null);
    void loadPreviewBytes(key, async () => {
      const file = await readLocalBytes(sourcePath);
      return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
    }).then(
      (next) => {
        if (!cancel) setBytes(next);
      },
      (err: unknown) => {
        if (!cancel) setError(err instanceof Error ? err.message : String(err));
      },
    );
    return () => {
      cancel = true;
    };
  }, [key, sourcePath]);

  return { bytes: key ? bytes ?? peekPreviewBytes(key) : bytes, error };
}
