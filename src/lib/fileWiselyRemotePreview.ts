/** Whether FileWisely should call openPreview for an SSH preview tab. */
export function needsFileWiselyRemotePreview(remote: {
  loading: boolean;
  error: string | null;
  cachePath: string | null;
} | null): boolean {
  if (remote == null) return true;
  if (remote.cachePath) return false;
  if (remote.loading) return false;
  if (remote.error) return false;
  return true;
}

/** SSH preview UI when the local cache path is not ready yet. */
export function fileWiselyRemotePreviewStatus(
  remote: {
    loading: boolean;
    error: string | null;
    cachePath: string | null;
  } | null,
): "ready" | "loading" | "error" | "missing" {
  if (remote?.cachePath) return "ready";
  if (remote?.error) return "error";
  if (remote?.loading || remote == null || needsFileWiselyRemotePreview(remote)) return "loading";
  return "missing";
}
