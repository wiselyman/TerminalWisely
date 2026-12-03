export type PdfSrcMode = "path" | "retained" | "bytes" | "none";

/**
 * First open sticks to a filesystem path so a later byte cache warm-up does not
 * swap the iframe src and flash a delayed loading state.
 * A fresh mount may use a retained blob URL (CJK-safe remount).
 */
export function selectPdfSrcMode(input: {
  hasPath: boolean;
  hasRetainedUrl: boolean;
  hasBytes: boolean;
  pathPaintLocked: boolean;
}): PdfSrcMode {
  if (input.pathPaintLocked && input.hasPath) return "path";
  if (input.hasRetainedUrl) return "retained";
  if (input.hasPath) return "path";
  if (input.hasBytes) return "bytes";
  return "none";
}
