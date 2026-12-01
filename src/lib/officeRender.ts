import { wordPreviewOptions, type OfficePackageKind } from "./officePackage";

type SlideViewer = { destroy: () => void };

/** Draw one OOXML package into a node the caller owns. */
export async function renderOfficeSurface(
  surface: HTMLElement,
  bytes: ArrayBuffer,
  kind: Exclude<OfficePackageKind, "unsupported">,
): Promise<void> {
  if (kind === "word") {
    await renderWordDocument(surface, bytes);
    return;
  }
  if (kind === "sheet") {
    await renderSheetDocument(surface, bytes);
    return;
  }
  const slides = await import("@aiden0z/pptx-renderer");
  const viewer = await slides.PptxViewer.open(bytes, surface, {
    fitMode: "contain",
    renderMode: "list",
    lazyMedia: true,
    lazySlides: true,
    listOptions: { windowed: true, initialSlides: 2, batchSize: 2 },
  }) as SlideViewer;
  surface.classList.add("filewisely-pptx");
  surface.addEventListener("filewisely-office-destroy", () => viewer.destroy(), { once: true });
}

export async function renderWordDocument(host: HTMLElement, bytes: ArrayBuffer): Promise<void> {
  const docx = await import("docx-preview");
  const style = document.createElement("style");
  const scroll = document.createElement("div");
  scroll.className = "filewisely-word-scroll ofv-viewport";
  host.append(style, scroll);
  await docx.renderAsync(bytes, scroll, style, wordPreviewOptions);
}

type SheetPreviewer = {
  preview: (bytes: ArrayBuffer) => Promise<void>;
  destroy: () => void;
  xs?: { reRender?: () => void };
};

async function renderSheetDocument(host: HTMLElement, bytes: ArrayBuffer): Promise<void> {
  host.classList.add("filewisely-sheet");
  const [{ default: jsPreviewExcel }] = await Promise.all([
    import("@js-preview/excel"),
    import("@js-preview/excel/lib/index.css"),
  ]);
  const previewer = jsPreviewExcel.init(host, { showContextmenu: false }) as SheetPreviewer;
  const refit = () => {
    if (host.clientWidth > 0 && host.clientHeight > 0) previewer.xs?.reRender?.();
  };
  const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(refit);
  resize?.observe(host);
  host.addEventListener("filewisely-office-destroy", () => {
    resize?.disconnect();
    previewer.destroy();
  }, { once: true });
  await previewer.preview(bytes);
  refit();
}
