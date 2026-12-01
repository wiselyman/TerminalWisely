export interface KindleChapter {
  title: string;
  html: string;
}

export type KindleBook =
  | { status: "locked" }
  | { status: "unsupported" }
  | { status: "chapters"; title: string; chapters: KindleChapter[] };

export function sanitizeBookHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

export function readKindleBook(bytes: Uint8Array): KindleBook {
  const records = palmRecords(bytes);
  if (!records) return { status: "unsupported" };
  const primary = readSection(records, 0);
  if (!primary) return { status: "unsupported" };
  if (primary.encrypted) return { status: "locked" };
  const kf8 = primary.kf8Record == null ? null : readSection(records, primary.kf8Record);
  if (kf8?.encrypted) return { status: "locked" };
  const section = kf8?.html ? kf8 : primary;
  if (!section.html) return { status: "unsupported" };
  const chapters = chaptersFromHtml(section.html, section.title || "Book");
  if (chapters.length === 0) return { status: "unsupported" };
  return { status: "chapters", title: section.title || chapters[0]?.title || "Book", chapters };
}

interface PalmSection {
  encrypted: boolean;
  html: string | null;
  title: string;
  kf8Record: number | null;
}

function readSection(records: Uint8Array[], headerIndex: number): PalmSection | null {
  const header = records[headerIndex];
  if (!header || header.length < 16) return null;
  const compression = u16(header, 0);
  const textLength = u32(header, 4);
  const textRecords = u16(header, 8);
  const encryption = u16(header, 12);
  if (header.length < 20 || ascii(header, 16, 4) !== "MOBI") return null;
  const headerLength = u32(header, 20);
  const encoding = header.length >= 32 ? u32(header, 28) : 65001;
  const title = bookTitle(header);
  const exth = exthRecords(header, headerLength);
  const kf8 = exth.get(121) ?? null;
  const trailFlags = headerLength > 0xf2 && header.length >= 16 + 0xf2 + 2 ? u16(header, 16 + 0xf2) : 0;
  if (encryption !== 0) return { encrypted: true, html: null, title, kf8Record: kf8 };
  if (compression !== 1 && compression !== 2) return { encrypted: false, html: null, title, kf8Record: kf8 };
  const parts: Uint8Array[] = [];
  for (let index = 1; index <= textRecords; index += 1) {
    const record = records[headerIndex + index];
    if (!record) break;
    const trail = trailingSize(record, trailFlags);
    const body = record.subarray(0, Math.max(0, record.length - trail));
    parts.push(compression === 2 ? palmDocDecompress(body) : body);
  }
  let merged = concat(parts);
  if (textLength > 0 && textLength < merged.length) merged = merged.subarray(0, textLength);
  const html = decodeBookText(merged, encoding).replace(/\u0000/g, "").trim();
  return { encrypted: false, html: html || null, title, kf8Record: kf8 == null ? null : kf8 + 1 };
}

function chaptersFromHtml(html: string, bookTitle: string): KindleChapter[] {
  const clean = sanitizeBookHtml(html).trim();
  if (!clean) return [];
  const pages = clean.split(/<mbp:pagebreak\b[^>]*>/i).map((part) => part.trim()).filter(Boolean);
  const parts = pages.length > 1 ? pages : splitOnHeadings(clean);
  return parts.map((part, index) => ({
    title: firstHeading(part) || (index === 0 ? bookTitle : `Chapter ${index + 1}`),
    html: part,
  }));
}

function splitOnHeadings(html: string): string[] {
  const indexes = [...html.matchAll(/<h1\b/gi)].map((match) => match.index ?? 0).filter((index) => index > 0);
  if (indexes.length === 0) return [html];
  const parts: string[] = [];
  let start = 0;
  for (const index of indexes) {
    const previous = html.slice(start, index).trim();
    if (previous) parts.push(previous);
    start = index;
  }
  const last = html.slice(start).trim();
  if (last) parts.push(last);
  return parts.length > 0 ? parts : [html];
}

function firstHeading(html: string): string {
  const match = html.match(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i);
  if (!match?.[1]) return "";
  return match[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function bookTitle(header: Uint8Array): string {
  if (header.length < 92) return "";
  const offset = u32(header, 84);
  const length = u32(header, 88);
  if (length === 0 || offset + length > header.length) return "";
  return decodeBookText(header.subarray(offset, offset + length), 65001).replace(/\u0000/g, "").trim();
}

function exthRecords(header: Uint8Array, headerLength: number): Map<number, number> {
  const records = new Map<number, number>();
  if (header.length < 132 || (u32(header, 128) & 0x40) === 0) return records;
  const start = 16 + headerLength;
  if (start + 12 > header.length || ascii(header, start, 4) !== "EXTH") return records;
  const count = u32(header, start + 8);
  let cursor = start + 12;
  for (let index = 0; index < count && cursor + 8 <= header.length; index += 1) {
    const type = u32(header, cursor);
    const length = u32(header, cursor + 4);
    if (length < 8 || cursor + length > header.length) break;
    if (length >= 12) records.set(type, u32(header, cursor + 8));
    cursor += length;
  }
  return records;
}

function palmRecords(bytes: Uint8Array): Uint8Array[] | null {
  if (bytes.length < 78 || ascii(bytes, 60, 4) !== "BOOK" || ascii(bytes, 64, 4) !== "MOBI") return null;
  const count = u16(bytes, 76);
  if (count === 0 || 78 + count * 8 > bytes.length) return null;
  const records: Uint8Array[] = [];
  for (let index = 0; index < count; index += 1) {
    const offset = u32(bytes, 78 + index * 8);
    const next = index + 1 < count ? u32(bytes, 78 + (index + 1) * 8) : bytes.length;
    if (offset > next || next > bytes.length) return null;
    records.push(bytes.subarray(offset, next));
  }
  return records;
}

function palmDocDecompress(data: Uint8Array): Uint8Array {
  const out: number[] = [];
  let cursor = 0;
  while (cursor < data.length) {
    const code = data[cursor++] ?? 0;
    if (code === 0 || (code >= 9 && code <= 0x7f)) {
      out.push(code);
    } else if (code <= 8) {
      for (let count = 0; count < code && cursor < data.length; count += 1) out.push(data[cursor++] ?? 0);
    } else if (code <= 0xbf) {
      if (cursor >= data.length) break;
      const next = data[cursor++] ?? 0;
      const distance = ((code & 0x3f) << 5) + (next >> 3);
      const length = (next & 0x07) + 3;
      if (distance <= 0 || distance > out.length) break;
      for (let count = 0; count < length; count += 1) out.push(out[out.length - distance] ?? 0);
    } else {
      out.push(32, code ^ 0x80);
    }
  }
  return Uint8Array.from(out);
}

function trailingSize(data: Uint8Array, flags: number): number {
  if (flags === 0 || data.length === 0) return 0;
  let size = 0;
  const entry = (available: Uint8Array) => {
    for (let index = 0; index < available.length; index += 1) {
      if ((available[available.length - 1 - index] ?? 0) & 0x80) return index + 1;
    }
    return 1;
  };
  for (let bit = 15; bit >= 1; bit -= 1) {
    if ((flags & (1 << bit)) === 0) continue;
    const available = data.subarray(0, data.length - size);
    size += entry(available);
  }
  if (flags & 1) {
    const marker = data[data.length - size - 1] ?? 0;
    size += (marker & 3) + 1;
  }
  return Math.min(size, data.length);
}

function decodeBookText(bytes: Uint8Array, encoding: number): string {
  if (encoding === 1252) return new TextDecoder("windows-1252").decode(bytes);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const merged = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    merged.set(part, offset);
    offset += part.length;
  }
  return merged;
}

function u16(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
}

function u32(bytes: Uint8Array, offset: number): number {
  return (((bytes[offset] ?? 0) * 0x1000000) + ((bytes[offset + 1] ?? 0) << 16) + ((bytes[offset + 2] ?? 0) << 8) + (bytes[offset + 3] ?? 0)) >>> 0;
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let text = "";
  for (let index = 0; index < length; index += 1) text += String.fromCharCode(bytes[offset + index] ?? 0);
  return text;
}
