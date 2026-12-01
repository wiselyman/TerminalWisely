import { invoke } from "@tauri-apps/api/core";
import type { DesktopTarget } from "./desktopTarget";
import { getLocalPathSize } from "./localFsApi";
import type { PathSizeResult } from "../types";

/** File length only. Directories and probe failures stay unknown so they are not read as text. */
export async function probeFileWiselyBytes(target: DesktopTarget, path: string): Promise<number | null> {
  try {
    if (target.kind === "local") {
      const result = await getLocalPathSize(path);
      return result.kind === "file" ? result.size_bytes : null;
    }
    const result = await invoke<PathSizeResult>("get_path_size", {
      request: { session_id: target.sessionId, path, sudo_password: null },
    });
    return result.kind === "file" ? result.size_bytes : null;
  } catch {
    return null;
  }
}
