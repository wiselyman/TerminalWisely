const urlsByKey = new Map<string, string>();

export function clearPreviewPdfUrlsForTests(): void {
  for (const url of urlsByKey.values()) URL.revokeObjectURL(url);
  urlsByKey.clear();
}

export function peekPreviewPdfUrl(key: string): string | null {
  return urlsByKey.get(key) ?? null;
}

/** One blob URL per document key for the life of the byte session. */
export function retainPreviewPdfUrl(key: string, bytes: ArrayBuffer): string {
  const hit = urlsByKey.get(key);
  if (hit) return hit;
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  urlsByKey.set(key, url);
  return url;
}

export function forgetPreviewPdfUrl(key: string): void {
  const url = urlsByKey.get(key);
  if (!url) return;
  urlsByKey.delete(key);
  URL.revokeObjectURL(url);
}
