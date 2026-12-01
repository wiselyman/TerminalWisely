import { useEffect, type RefObject } from "react";
import { fitOfficeSlides } from "../../lib/fileWiselyOfficeKeep";

/** Refit the current slides when the content pane changes. Hidden panes report 0 and are skipped. */
export function useOfficeSlideContain(rootRef: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return undefined;
    const root = rootRef.current;
    if (!root) return undefined;
    let frame = 0;
    const fit = () => {
      const viewer = root.querySelector<HTMLElement>(".filewisely-pptx, .ofv-pptx-viewer, .ofv-ppt-binary-viewer");
      if (!viewer) return;
      const zoom = Number.parseFloat(viewer.closest<HTMLElement>(".ofv-panel")?.style.getPropertyValue("--ofv-office-zoom") || "1");
      if (Number.isFinite(zoom) && zoom !== 1) return;
      fitOfficeSlides(root, viewer.clientWidth, viewer.clientHeight);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(fit);
        });
      });
    };
    schedule();
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    resize?.observe(root);
    const mutations = new MutationObserver(schedule);
    mutations.observe(root, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      mutations.disconnect();
    };
  }, [enabled, rootRef]);
}
