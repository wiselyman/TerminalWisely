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

type SheetCols = {
  len: number;
  width?: number;
  indexWidth?: number;
  getWidth?: (index: number) => number;
};

type SheetPreviewer = {
  preview: (bytes: ArrayBuffer) => Promise<void>;
  destroy: () => void;
  xs?: {
    reRender?: () => void;
    sheet?: { reload?: () => void };
    data?: { cols?: SheetCols };
  };
};

/** Grow empty columns until their widths cover the pane (workbook may shrink cols.len to used range). */
function ensureSheetColsFillWidth(cols: SheetCols, viewWidth: number): void {
  const indexWidth = cols.indexWidth ?? 60;
  const defaultWidth = Math.max(cols.width ?? 80, 1);
  let covered = indexWidth;
  for (let i = 0; i < cols.len; i += 1) {
    covered += cols.getWidth?.(i) ?? defaultWidth;
  }
  while (covered < viewWidth) {
    cols.len += 1;
    covered += defaultWidth;
  }
}

async function renderSheetDocument(host: HTMLElement, bytes: ArrayBuffer): Promise<void> {
  host.classList.add("filewisely-sheet");
  const [{ default: jsPreviewExcel }] = await Promise.all([
    import("@js-preview/excel"),
    import("@js-preview/excel/lib/index.css"),
  ]);
  const previewer = jsPreviewExcel.init(host, { showContextmenu: false, minColLength: 40 }) as SheetPreviewer;
  const refit = () => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!(width > 0 && height > 0)) return;
    // js-preview sizes from wrapper.clientWidth with a 1200px fallback — pin the
    // wrapper to the Workbench pane so fullscreen does not leave a right gutter.
    const wrap = host.querySelector<HTMLElement>(".vue-office-excel");
    if (wrap) {
      wrap.style.width = `${width}px`;
      wrap.style.height = `${height}px`;
    }
    const cols = previewer.xs?.data?.cols;
    if (cols) ensureSheetColsFillWidth(cols, width);
    // reRender alone leaves .x-spreadsheet at the first measured width; reload runs $r.
    previewer.xs?.sheet?.reload?.();
    previewer.xs?.reRender?.();
  };
  const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(refit);
  resize?.observe(host);
  host.addEventListener("filewisely-office-destroy", () => {
    resize?.disconnect();
    previewer.destroy();
  }, { once: true });
  await previewer.preview(bytes);
  refit();
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(() => requestAnimationFrame(refit));
  }
}
