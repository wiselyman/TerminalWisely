export type KeptPreviewMount = { path: string; visible: boolean; mounted: boolean };

export type SlideBox = { width: number; height: number; offsetX: number; offsetY: number };

const WARM_PDF_LIMIT = 2;

export function isPdfPreviewPath(path: string): boolean {
  return path.toLowerCase().endsWith(".pdf");
}

/** Most-recent PDF first. Non-PDF activation leaves the warm list unchanged. */
export function nextWarmPdfPaths(
  warm: readonly string[],
  activePath: string | null,
  limit = WARM_PDF_LIMIT,
): string[] {
  if (!activePath || !isPdfPreviewPath(activePath)) return [...warm].slice(0, limit);
  return [activePath, ...warm.filter((path) => path !== activePath)].slice(0, limit);
}

/**
 * Active preview is visible. Office stays unmounted when hidden.
 * Up to two warm PDF paths stay mounted (hidden) to avoid PDF engine cold starts.
 */
export function keptPreviewMounts(
  paths: readonly string[],
  activePath: string | null,
  showPreviews: boolean,
  warmPdfPaths: readonly string[] = [],
): KeptPreviewMount[] {
  const warm = new Set(
    showPreviews
      ? nextWarmPdfPaths(warmPdfPaths, activePath && isPdfPreviewPath(activePath) ? activePath : null)
      : [],
  );
  return paths.map((path) => {
    const visible = showPreviews && path === activePath;
    const mounted = visible || (showPreviews && warm.has(path));
    return { path, visible, mounted };
  });
}

/** Largest box that keeps the slide aspect ratio inside the pane. */
export function containedSlideBox(
  paneWidth: number,
  paneHeight: number,
  slideWidth: number,
  slideHeight: number,
): SlideBox | null {
  if (!(paneWidth > 0) || !(paneHeight > 0) || !(slideWidth > 0) || !(slideHeight > 0)) return null;
  const scale = Math.min(paneWidth / slideWidth, paneHeight / slideHeight);
  const width = slideWidth * scale;
  const height = slideHeight * scale;
  return {
    width,
    height,
    offsetX: (paneWidth - width) / 2,
    offsetY: (paneHeight - height) / 2,
  };
}

function rememberedNatural(element: HTMLElement): { width: number; height: number } | null {
  const storedWidth = Number(element.dataset.filewiselyNaturalWidth);
  const storedHeight = Number(element.dataset.filewiselyNaturalHeight);
  if (storedWidth > 0 && storedHeight > 0) return { width: storedWidth, height: storedHeight };
  const width = Number.parseFloat(element.style.width);
  const height = Number.parseFloat(element.style.height);
  if (!(width > 0) || !(height > 0)) return null;
  element.dataset.filewiselyNaturalWidth = String(width);
  element.dataset.filewiselyNaturalHeight = String(height);
  return { width, height };
}

function parseAspect(value: string): { width: number; height: number } | null {
  const match = value.trim().match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!(width > 0) || !(height > 0)) return null;
  return { width, height };
}

function fitPptxSlide(slide: HTMLElement, paneWidth: number, paneHeight: number) {
  const display = slide.firstElementChild;
  const naturalElement = display?.firstElementChild;
  if (!(display instanceof HTMLElement) || !(naturalElement instanceof HTMLElement)) return;
  const natural = rememberedNatural(naturalElement);
  if (!natural) return;
  const box = containedSlideBox(paneWidth, paneHeight, natural.width, natural.height);
  if (!box) return;
  slide.style.margin = "0px";
  slide.style.width = `${paneWidth}px`;
  slide.style.height = `${paneHeight}px`;
  slide.style.display = "flex";
  slide.style.alignItems = "center";
  slide.style.justifyContent = "center";
  slide.style.overflow = "hidden";
  slide.style.flex = "0 0 auto";
  display.style.width = `${box.width}px`;
  display.style.height = `${box.height}px`;
  display.style.flex = "0 0 auto";
  naturalElement.style.transform = `scale(${box.width / natural.width})`;
  naturalElement.style.transformOrigin = "top left";
}

function fitBinarySlides(viewer: HTMLElement, paneWidth: number, paneHeight: number) {
  const aspect = parseAspect(viewer.style.getPropertyValue("--ofv-ppt-aspect"));
  if (!aspect) return;
  const box = containedSlideBox(paneWidth, paneHeight, aspect.width, aspect.height);
  if (!box) return;
  for (const slide of viewer.querySelectorAll<HTMLElement>(".ofv-ppt-binary-slide")) {
    slide.style.width = `${box.width}px`;
    slide.style.height = `${box.height}px`;
  }
}

function scaleFromTransform(value: string): number | null {
  const scale = value.match(/scale\(([0-9.]+)\)/);
  if (scale) return Number(scale[1]);
  const matrix = value.match(/matrix\(([0-9.]+)(?:\s|,)/);
  if (matrix) return Number(matrix[1]);
  return null;
}

/** Keep slide text in the page. A CSS scale inside a smaller overflow box is clipped before it paints. */
function revealPptxText(root: ParentNode): void {
  const stage = root instanceof Element && root.classList.contains("filewisely-pptx")
    ? root
    : root.querySelector(".filewisely-pptx");
  if (!stage) return;
  for (const slide of stage.querySelectorAll<HTMLElement>("[data-slide-index] > div > div")) {
    const scale = scaleFromTransform(slide.style.transform);
    if (scale === null || !(scale > 0)) continue;
    slide.style.transform = "none";
    slide.style.zoom = String(scale);
  }
}

/** Fit already-rendered slides into the pane. A zero pane (hidden tab) changes nothing. */
export function fitOfficeSlides(root: ParentNode, paneWidth: number, paneHeight: number): void {
  if (!(paneWidth > 0) || !(paneHeight > 0)) return;
  revealPptxText(root);
  const pptx = root.querySelector(".ofv-pptx-viewer");
  if (pptx) {
    for (const child of pptx.children) {
      if (child instanceof HTMLElement && child.hasAttribute("data-slide-index")) fitPptxSlide(child, paneWidth, paneHeight);
    }
  }
  const binary = root.querySelector<HTMLElement>(".ofv-ppt-binary-viewer");
  if (binary) fitBinarySlides(binary, paneWidth, paneHeight);
}
