import { useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import type { DesktopTarget } from "../../lib/desktopTarget";
import { extensionOfPath, previewKindFromExtension } from "../../lib/fileType";
import { neighborImagePath, siblingImagePaths } from "../../lib/fileWiselyImageNav";
import { listLocalDirectory } from "../../lib/localFsApi";
import type { ListLocalDirectoryResult } from "../../types";

type Props = {
  target: DesktopTarget;
  path: string | null;
  onNavigate: (path: string) => void;
  children: ReactNode;
};

function parentPath(path: string): string {
  const normalized = path.replace(/\\/g, "/");
  const index = normalized.lastIndexOf("/");
  if (index <= 0) return "/";
  return normalized.slice(0, index);
}

export function FileWiselyImageNav({ target, path, onNavigate, children }: Props) {
  const { t } = useTranslation("tools");
  const [siblings, setSiblings] = useState<string[]>([]);
  const isImage = Boolean(path && previewKindFromExtension(extensionOfPath(path)) === "image");

  useEffect(() => {
    if (!path || !isImage) {
      setSiblings([]);
      return;
    }
    let cancelled = false;
    const folder = parentPath(path);
    const load = target.kind === "local"
      ? listLocalDirectory(folder)
      : invoke<ListLocalDirectoryResult>("list_remote_directory", {
          request: { session_id: target.sessionId, path: folder },
        });
    void load.then((result) => {
      if (!cancelled) setSiblings(siblingImagePaths(result.entries, path));
    }).catch(() => {
      if (!cancelled) setSiblings([]);
    });
    return () => { cancelled = true; };
  }, [path, isImage, target]);

  const previous = path ? neighborImagePath(siblings, path, "prev") : null;
  const next = path ? neighborImagePath(siblings, path, "next") : null;
  const showButtons = isImage && siblings.length > 1;

  useEffect(() => {
    if (!showButtons || !path) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const targetNode = event.target;
      if (targetNode instanceof HTMLElement) {
        if (targetNode.closest("input, textarea, select, [contenteditable=true], [data-testid=filewisely-tree-resizer]")) return;
      }
      if (event.key === "ArrowLeft" && previous) {
        event.preventDefault();
        onNavigate(previous);
      } else if (event.key === "ArrowRight" && next) {
        event.preventDefault();
        onNavigate(next);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showButtons, path, previous, next, onNavigate]);

  return (
    <div className="filewisely-image-nav">
      {children}
      {showButtons ? (
        <>
          <button
            type="button"
            className="filewisely-image-nav-btn is-prev"
            data-testid="filewisely-image-prev"
            aria-label={t("fileWisely.previousImage")}
            disabled={!previous}
            onClick={() => previous && onNavigate(previous)}
          >
            ‹
          </button>
          <button
            type="button"
            className="filewisely-image-nav-btn is-next"
            data-testid="filewisely-image-next"
            aria-label={t("fileWisely.nextImage")}
            disabled={!next}
            onClick={() => next && onNavigate(next)}
          >
            ›
          </button>
        </>
      ) : null}
    </div>
  );
}
