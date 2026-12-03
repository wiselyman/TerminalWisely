import { useEffect, useState } from "react";
import { readLocalBytes } from "../../lib/localFsApi";
import {
  loadPreviewBytes,
  peekPreviewBytes,
  pinPreviewKey,
  unpinPreviewKey,
} from "../../lib/previewByteCache";

/** Bytes for a preview. Hot LRU hits skip disk; the active key stays pinned. */
export function usePreviewBytes(key: string | null, sourcePath: string | null) {
  const initial = key ? peekPreviewBytes(key) : null;
  const [bytes, setBytes] = useState<ArrayBuffer | null>(initial);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!key || !sourcePath) return undefined;
    let cancel = false;
    pinPreviewKey(key);
    const hit = peekPreviewBytes(key);
    if (!hit) {
      setBytes(null);
      setError(null);
    }
    void loadPreviewBytes(key, async () => {
      const file = await readLocalBytes(sourcePath);
      return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
    }).then(
      (next) => {
        if (!cancel) {
          setBytes(next);
          setError(null);
        }
      },
      (err: unknown) => {
        if (!cancel) setError(err instanceof Error ? err.message : String(err));
      },
    );
    return () => {
      cancel = true;
      unpinPreviewKey(key);
    };
  }, [key, sourcePath]);

  return { bytes: key ? bytes ?? peekPreviewBytes(key) : bytes, error };
}
