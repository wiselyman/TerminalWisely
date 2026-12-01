import type { ReadingPlace, ReadingSurface } from "./readingProgress";

export function captureReadingPlace(root: ParentNode, surface: ReadingSurface): ReadingPlace | null {
  if (surface === "pdf") {
    const input = root.querySelector<HTMLInputElement>(".ofv-pdf-page-navigator input");
    const page = Number(input?.value);
    return Number.isFinite(page) && page >= 1 ? { surface: "pdf", page: Math.floor(page) } : null;
  }
  if (surface === "book") {
    const chapters = [...root.querySelectorAll<HTMLElement>(".ofv-epub-chapter")];
    if (chapters.length === 0) return null;
    const top = root instanceof Element ? root.getBoundingClientRect().top : 0;
    let nearest = 0;
    let distance = Number.POSITIVE_INFINITY;
    chapters.forEach((chapter, index) => {
      const delta = Math.abs(chapter.getBoundingClientRect().top - top);
      if (delta < distance) {
        distance = delta;
        nearest = index;
      }
    });
    return { surface: "book", chapter: nearest };
  }
  if (surface === "word") {
    const scroller = root.querySelector<HTMLElement>(".ofv-viewport");
    if (!scroller) return null;
    const span = scroller.scrollHeight - scroller.clientHeight;
    if (span <= 0) return { surface: "word", ratio: 0 };
    return { surface: "word", ratio: Math.min(1, Math.max(0, scroller.scrollTop / span)) };
  }
  if (surface === "slides") {
    const slides = [...root.querySelectorAll<HTMLElement>("[data-slide-index]")];
    if (slides.length === 0) return null;
    const top = root instanceof Element ? root.getBoundingClientRect().top : 0;
    let nearest = 0;
    let distance = Number.POSITIVE_INFINITY;
    slides.forEach((slide) => {
      const index = Number(slide.getAttribute("data-slide-index"));
      const delta = Math.abs(slide.getBoundingClientRect().top - top);
      if (Number.isFinite(index) && delta < distance) {
        distance = delta;
        nearest = index;
      }
    });
    return { surface: "slides", slide: nearest };
  }
  const selected = [...root.querySelectorAll<HTMLElement>(".x-spreadsheet-menu > li, .ofv-tabs [role='tab']")];
  const index = selected.findIndex((tab) => tab.classList.contains("active") || tab.getAttribute("aria-selected") === "true");
  return index >= 0 ? { surface: "sheet", sheet: index } : null;
}

export function applyReadingPlace(root: ParentNode, place: ReadingPlace): boolean {
  if (place.surface === "pdf") {
    const input = root.querySelector<HTMLInputElement>(".ofv-pdf-page-navigator input");
    if (!input) return false;
    input.value = String(place.page);
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  if (place.surface === "book") {
    const chapter = root.querySelectorAll<HTMLElement>(".ofv-epub-chapter").item(place.chapter);
    if (!chapter) return false;
    chapter.scrollIntoView({ block: "start" });
    return true;
  }
  if (place.surface === "word") {
    const scroller = root.querySelector<HTMLElement>(".ofv-viewport");
    if (!scroller) return false;
    const span = scroller.scrollHeight - scroller.clientHeight;
    scroller.scrollTop = span > 0 ? span * place.ratio : 0;
    return true;
  }
  if (place.surface === "slides") {
    const slide = root.querySelector<HTMLElement>(`[data-slide-index="${place.slide}"]`);
    if (!slide) return false;
    slide.scrollIntoView({ block: "start" });
    return true;
  }
  const tab = root.querySelectorAll<HTMLElement>(".x-spreadsheet-menu > li, .ofv-tabs [role='tab']").item(place.sheet);
  if (!tab) return false;
  tab.click();
  return true;
}
