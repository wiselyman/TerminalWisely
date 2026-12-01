/** @vitest-environment jsdom */
import { Document, ImageRun, Packer, Paragraph, Table, TableCell, TableRow } from "docx";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { renderOfficeSurface, renderWordDocument } from "./officeRender";
import {
  officePackageKind,
  readSheetGrids,
  renderSheetTable,
  sheetColumnWidthPx,
  wordPageZoom,
  wordPreviewOptions,
} from "./officePackage";

const css = readFileSync(resolve(import.meta.dirname, "../components/desktop/FileWiselyWindow.css"), "utf8");
const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (char) => char.charCodeAt(0));

describe("office package viewers", () => {
  it("keeps Word page geometry and draws tables and images with docx-preview", async () => {
    expect(officePackageKind("docx")).toBe("word");
    expect(officePackageKind("pptx")).toBe("slides");
    expect(officePackageKind("xlsx")).toBe("sheet");
    expect(officePackageKind("doc")).toBe("unsupported");
    expect(officePackageKind("png")).toBeNull();
    expect(wordPreviewOptions.ignoreWidth).toBe(false);
    expect(wordPreviewOptions.ignoreHeight).toBe(false);
    expect(wordPreviewOptions.useBase64URL).toBe(false);
    const renderSource = readFileSync(resolve(import.meta.dirname, "./officeRender.ts"), "utf8");
    expect(renderSource).not.toMatch(/^import\s+.*@js-preview\/excel/m);
    expect(renderSource).toContain('import("@js-preview/excel")');
    expect(renderSource).toContain("lazySlides: true");
    expect(renderSource).toContain("lazyMedia: true");
    expect(renderSource).toContain('fitMode: "contain"');
    expect(renderSource).not.toContain('fitMode: "none"');
    expect(renderSource).toContain("reRender");
    expect(renderSource).toContain("ResizeObserver");
    expect(wordPageZoom(832, 800)).toBeCloseTo(1);
    expect(wordPageZoom(432, 800)).toBeCloseTo(0.5);
    expect(wordPageZoom(0, 800)).toBe(1);

    const doc = new Document({
      sections: [{
        children: [
          new Paragraph({ children: [new ImageRun({ type: "png", data: png, transformation: { width: 40, height: 20 } })] }),
          new Table({
            rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Cell")] })] })],
          }),
        ],
      }],
    });
    const packed = await Packer.toBuffer(doc);
    const host = document.createElement("div");
    document.body.append(host);
    await renderWordDocument(host, packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength));
    const page = host.querySelector("section.docx");
    expect(page).toBeTruthy();
    expect(page?.querySelector("table")).toBeTruthy();
    expect(page?.querySelector("img")).toBeTruthy();
    expect(css).not.toMatch(/\.filewisely-word[^{]*docx[^{]*img[^{]*\{[^}]*max-width:\s*100%/);
    host.remove();
  });

  it("keeps Excel column widths instead of stretching the grid", async () => {
    expect(sheetColumnWidthPx({ wpx: 180 })).toBe(180);
    expect(sheetColumnWidthPx({ wpx: 48 })).toBe(48);
    const sheet = XLSX.utils.aoa_to_sheet([
      ["Name", "Qty"],
      ["Ada", 2],
    ]);
    sheet["!cols"] = [{ wpx: 180 }, { wpx: 48 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Data");
    const written = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const buffer = written.slice(0);
    const grids = await readSheetGrids(buffer);
    expect(grids).toHaveLength(1);
    expect(grids[0]?.rows[0]?.[0]).toBe("Name");
    expect(grids[0]?.rows[1]?.[0]).toBe("Ada");
    expect(grids[0]?.columns[0]).toBeGreaterThan(grids[0]?.columns[1] ?? 0);
    const table = renderSheetTable(grids[0]!);
    const widths = [...table.querySelectorAll("col")].map((col) => parseFloat((col as HTMLElement).style.width));
    expect(widths[0]).toBeGreaterThan(widths[1] ?? 0);
    expect(parseFloat(table.style.width)).toBeCloseTo(widths.reduce((sum, width) => sum + width, 0));
    expect(table.style.minWidth).toBe("");
    expect(css).not.toMatch(/\.filewisely-sheet-scroll table\s*\{[^}]*min-width:\s*100%/);
    const host = document.createElement("div");
    Object.assign(host.style, { width: "640px", height: "480px" });
    document.body.append(host);
    const context = new Proxy({}, {
      get: (_target, property) => {
        if (property === "measureText") return () => ({ width: 8 });
        if (property === "canvas") return document.createElement("canvas");
        return () => context;
      },
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => context as unknown as CanvasRenderingContext2D);
    URL.createObjectURL = () => "blob:sheet";
    URL.revokeObjectURL = () => undefined;
    vi.stubGlobal("XMLHttpRequest", class {
      status = 200;
      response: ArrayBuffer = buffer;
      responseType = "";
      onload: (() => void) | null = null;
      open() {}
      setRequestHeader() {}
      send() { this.onload?.(); }
    });
    await renderOfficeSurface(host, buffer, "sheet");
    expect(host.querySelector(".x-spreadsheet")).toBeTruthy();
    host.remove();
  });
});
