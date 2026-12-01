const WORD_PACKAGES = new Set(["docx", "docm", "dotx", "dotm"]);
const SLIDE_PACKAGES = new Set(["pptx", "pptm", "ppsx", "ppsm", "potx", "potm"]);
const SHEET_PACKAGES = new Set(["xlsx", "xlsm", "xltx", "xltm"]);
const LEGACY_OFFICE = new Set(["doc", "dot", "ppt", "pps", "xls", "xlt", "odt", "ods", "odp", "rtf", "wps"]);

export type OfficePackageKind = "word" | "slides" | "sheet" | "unsupported";

export type SheetColumnInfo = { wpx?: number; wch?: number; width?: number; hidden?: boolean };

export type SheetMerge = { row: number; column: number; rowspan: number; colspan: number };

export type SheetGrid = {
  name: string;
  columns: number[];
  rows: string[][];
  merges: SheetMerge[];
};

/** docx-preview options that keep the page box, tables, and images. */
export const wordPreviewOptions = {
  className: "docx",
  inWrapper: true,
  breakPages: true,
  ignoreWidth: false,
  ignoreHeight: false,
  ignoreFonts: false,
  renderHeaders: true,
  renderFooters: true,
  renderFootnotes: true,
  renderEndnotes: true,
  useBase64URL: false,
  experimental: true,
} as const;

type WorkbookCell = { w?: string; v?: unknown };
type WorkbookMerge = { s: { r: number; c: number }; e: { r: number; c: number } };
type WorkbookSheet = {
  "!ref"?: string;
  "!cols"?: SheetColumnInfo[];
  "!merges"?: WorkbookMerge[];
} & Record<string, WorkbookCell | undefined>;
type Workbook = { SheetNames: string[]; Sheets: Record<string, WorkbookSheet> };
type WorkbookModule = {
  read: (data: Uint8Array, options: { type: "array"; cellStyles: boolean; cellDates: boolean }) => Workbook;
  utils: {
    decode_range: (ref: string) => { s: { r: number; c: number }; e: { r: number; c: number } };
    encode_cell: (cell: { r: number; c: number }) => string;
  };
};

/** OOXML packages this viewer can lay out. Other office extensions stay unsupported. */
export function officePackageKind(extension: string): OfficePackageKind | null {
  const normalized = extension.toLowerCase();
  if (WORD_PACKAGES.has(normalized)) return "word";
  if (SLIDE_PACKAGES.has(normalized)) return "slides";
  if (SHEET_PACKAGES.has(normalized)) return "sheet";
  if (LEGACY_OFFICE.has(normalized)) return "unsupported";
  return null;
}

/** Pixel width from the workbook column record. Hidden columns stay at zero. */
export function sheetColumnWidthPx(column: SheetColumnInfo | undefined): number {
  if (column?.hidden) return 0;
  if (typeof column?.wpx === "number" && column.wpx > 0) return column.wpx;
  const chars = typeof column?.wch === "number" && column.wch > 0
    ? column.wch
    : typeof column?.width === "number" && column.width > 0
      ? column.width
      : 8.43;
  return Math.round(chars * 8 + 5);
}

/** Scale a page so it uses the content width and keeps its aspect ratio. */
export function wordPageZoom(paneWidth: number, pageWidth: number): number {
  if (!(paneWidth > 0) || !(pageWidth > 0)) return 1;
  return Math.max(1, paneWidth - 32) / pageWidth;
}

export function parseCssPx(value: string): number {
  const match = value.trim().match(/^(\d+(?:\.\d+)?)(px|pt)?$/);
  if (!match) return 0;
  const amount = Number(match[1]);
  return match[2] === "pt" ? amount * 96 / 72 : amount;
}

/** Fit the already rendered Word pages to the pane width. */
export function applyWordPageZoom(scroll: HTMLElement, paneWidth: number): void {
  const page = scroll.querySelector<HTMLElement>("section.docx");
  if (!page || !(paneWidth > 0)) return;
  const styled = parseCssPx(page.style.width);
  const natural = styled > 0 ? styled : Number(page.dataset.filewiselyPageWidth) || 0;
  if (!(natural > 0)) return;
  page.dataset.filewiselyPageWidth = String(natural);
  const wrapper = scroll.querySelector<HTMLElement>(".docx-wrapper");
  if (wrapper) wrapper.style.zoom = String(wordPageZoom(paneWidth, natural));
}

function cellText(cell: WorkbookCell | undefined): string {
  if (!cell) return "";
  if (typeof cell.w === "string") return cell.w;
  if (cell.v == null) return "";
  return String(cell.v);
}

/** Read sheet names, cell text, and column widths from workbook bytes. */
export async function readSheetGrids(bytes: ArrayBuffer): Promise<SheetGrid[]> {
  const xlsx = await import("xlsx") as unknown as WorkbookModule;
  const workbook = xlsx.read(new Uint8Array(bytes), { type: "array", cellStyles: true, cellDates: true });
  return workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    const range = xlsx.utils.decode_range(sheet?.["!ref"] || "A1");
    const columns: number[] = [];
    for (let column = range.s.c; column <= range.e.c; column += 1) {
      columns.push(sheetColumnWidthPx(sheet?.["!cols"]?.[column]));
    }
    const rows: string[][] = [];
    for (let row = range.s.r; row <= range.e.r; row += 1) {
      const values: string[] = [];
      for (let column = range.s.c; column <= range.e.c; column += 1) {
        values.push(cellText(sheet?.[xlsx.utils.encode_cell({ r: row, c: column })]));
      }
      rows.push(values);
    }
    const merges = (sheet?.["!merges"] ?? []).flatMap((merge) => {
      const row = merge.s.r - range.s.r;
      const column = merge.s.c - range.s.c;
      const rowspan = merge.e.r - merge.s.r + 1;
      const colspan = merge.e.c - merge.s.c + 1;
      if (row < 0 || column < 0 || row >= rows.length || column >= columns.length) return [];
      return [{ row, column, rowspan, colspan }];
    });
    return { name, columns, rows, merges };
  });
}

/** Build a fixed table whose columns keep the workbook widths. */
export function renderSheetTable(grid: SheetGrid): HTMLTableElement {
  const table = document.createElement("table");
  const colgroup = document.createElement("colgroup");
  let total = 0;
  for (const width of grid.columns) {
    const col = document.createElement("col");
    col.style.width = `${width}px`;
    total += width;
    colgroup.append(col);
  }
  table.append(colgroup);
  table.style.width = `${total}px`;
  table.style.tableLayout = "fixed";
  const covered = new Set<string>();
  const anchors = new Map<string, SheetMerge>();
  for (const merge of grid.merges) {
    anchors.set(`${merge.row}:${merge.column}`, merge);
    for (let row = merge.row; row < merge.row + merge.rowspan; row += 1) {
      for (let column = merge.column; column < merge.column + merge.colspan; column += 1) {
        if (row === merge.row && column === merge.column) continue;
        covered.add(`${row}:${column}`);
      }
    }
  }
  grid.rows.forEach((row, rowIndex) => {
    const tr = document.createElement("tr");
    row.forEach((value, columnIndex) => {
      if (covered.has(`${rowIndex}:${columnIndex}`)) return;
      const cell = document.createElement("td");
      cell.textContent = value;
      const merge = anchors.get(`${rowIndex}:${columnIndex}`);
      if (merge && merge.rowspan > 1) cell.rowSpan = merge.rowspan;
      if (merge && merge.colspan > 1) cell.colSpan = merge.colspan;
      tr.append(cell);
    });
    table.append(tr);
  });
  return table;
}
