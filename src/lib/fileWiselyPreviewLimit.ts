import {
  MAX_BINARY_PREVIEW_BYTES,
  extensionOfPath,
  isReadonlyBinaryPreviewKind,
  previewKindFromExtension,
} from "./fileType";

/** True when a binary Workbench preview would download/open past the hard size cap. */
export function isBinaryPreviewTooLarge(path: string, sizeBytes: number | null | undefined): boolean {
  if (sizeBytes == null || !Number.isFinite(sizeBytes) || sizeBytes < 0) return false;
  if (sizeBytes <= MAX_BINARY_PREVIEW_BYTES) return false;
  const kind = previewKindFromExtension(extensionOfPath(path), sizeBytes);
  return isReadonlyBinaryPreviewKind(kind);
}

export { MAX_BINARY_PREVIEW_BYTES };
