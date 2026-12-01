import { describe, expect, it } from "vitest";
import { readKindleBook, sanitizeBookHtml } from "./kindleBook";

describe("readKindleBook", () => {
  it("splits an unencrypted book into chapters and strips active content", () => {
    const html = "<h1>Intro</h1><p onclick=\"alert(1)\">Hello</p><script>bad()</script><mbp:pagebreak /><h1>Next</h1><p>There</p>";
    const book = readKindleBook(palmDatabase([
      mobiHeader({ compression: 1, encryption: 0, text: html, title: "Guide" }),
      textBytes(html),
    ]));
    expect(book.status).toBe("chapters");
    if (book.status !== "chapters") return;
    expect(book.title).toBe("Guide");
    expect(book.chapters.map((chapter) => chapter.title)).toEqual(["Intro", "Next"]);
    expect(book.chapters[0]?.html).not.toContain("script");
    expect(book.chapters[0]?.html).not.toContain("onclick");
  });

  it("reads PalmDOC compression and the KF8 section", () => {
    const compressed = readKindleBook(palmDatabase([
      mobiHeader({ compression: 2, encryption: 0, text: "abcabc", title: "Packed" }),
      Uint8Array.of(0x03, 97, 98, 99, 0x80, 24),
    ]));
    expect(compressed.status).toBe("chapters");
    if (compressed.status === "chapters") expect(compressed.chapters[0]?.html).toBe("abcabc");

    const real = "<h1>Real</h1><p>Chapter</p>";
    const kf8 = readKindleBook(palmDatabase([
      mobiHeader({ compression: 1, encryption: 0, text: "<p>old</p>", title: "Old", kf8Boundary: 2 }),
      textBytes("<p>old</p>"),
      textBytes("BOUNDARY"),
      mobiHeader({ compression: 1, encryption: 0, text: real, title: "Real" }),
      textBytes(real),
    ]));
    expect(kf8.status).toBe("chapters");
    if (kf8.status === "chapters") expect(kf8.chapters[0]?.title).toBe("Real");
  });

  it("reports a locked Kindle file and leaves other binaries unsupported", () => {
    const locked = readKindleBook(palmDatabase([
      mobiHeader({ compression: 1, encryption: 2, text: "<p>secret</p>", title: "Locked" }),
      textBytes("<p>secret</p>"),
    ]));
    expect(locked).toEqual({ status: "locked" });
    expect(readKindleBook(textBytes("not a book"))).toEqual({ status: "unsupported" });
  });
});

describe("sanitizeBookHtml", () => {
  it("removes script and inline handlers", () => {
    expect(sanitizeBookHtml("<p onclick='x()'>Hi</p><script>x()</script>")).toBe("<p>Hi</p>");
  });
});

function palmDatabase(records: Uint8Array[]): Uint8Array {
  const headerLength = 78 + records.length * 8;
  let size = headerLength;
  const offsets = records.map((record) => {
    const offset = size;
    size += record.length;
    return offset;
  });
  const bytes = new Uint8Array(size);
  bytes.set(textBytes("BOOK"), 60);
  bytes.set(textBytes("MOBI"), 64);
  bytes[76] = (records.length >> 8) & 0xff;
  bytes[77] = records.length & 0xff;
  offsets.forEach((offset, index) => writeU32(bytes, 78 + index * 8, offset));
  let cursor = headerLength;
  for (const record of records) {
    bytes.set(record, cursor);
    cursor += record.length;
  }
  return bytes;
}

function mobiHeader(options: { compression: number; encryption: number; text: string; title: string; kf8Boundary?: number }): Uint8Array {
  const title = textBytes(options.title);
  const body = textBytes(options.text);
  const headerLength = 232;
  const exth = options.kf8Boundary == null ? new Uint8Array() : exthBoundary(options.kf8Boundary);
  const header = new Uint8Array(16 + headerLength + exth.length + title.length);
  writeU16(header, 0, options.compression);
  writeU32(header, 4, body.length);
  writeU16(header, 8, 1);
  writeU16(header, 10, 4096);
  writeU16(header, 12, options.encryption);
  header.set(textBytes("MOBI"), 16);
  writeU32(header, 20, headerLength);
  writeU32(header, 28, 65001);
  const titleOffset = 16 + headerLength + exth.length;
  writeU32(header, 84, titleOffset);
  writeU32(header, 88, title.length);
  if (exth.length > 0) {
    writeU32(header, 128, 0x40);
    header.set(exth, 16 + headerLength);
  }
  header.set(title, titleOffset);
  return header;
}

function exthBoundary(boundary: number): Uint8Array {
  const data = new Uint8Array(24);
  data.set(textBytes("EXTH"), 0);
  writeU32(data, 4, data.length);
  writeU32(data, 8, 1);
  writeU32(data, 12, 121);
  writeU32(data, 16, 12);
  writeU32(data, 20, boundary);
  return data;
}

function textBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function writeU16(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = (value >> 8) & 0xff;
  bytes[offset + 1] = value & 0xff;
}

function writeU32(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = (value >>> 24) & 0xff;
  bytes[offset + 1] = (value >>> 16) & 0xff;
  bytes[offset + 2] = (value >>> 8) & 0xff;
  bytes[offset + 3] = value & 0xff;
}
