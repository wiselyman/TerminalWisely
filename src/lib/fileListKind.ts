import type { LocalFsEntry } from "../types";
import { extensionOfPath, previewKindFromExtension } from "./fileType";

const EXTENSION_LABELS: Record<string, { zh: string; en: string }> = {
  pdf: { zh: "PDF 文档", en: "PDF document" },
  png: { zh: "PNG 图像", en: "PNG image" },
  jpg: { zh: "JPEG 图像", en: "JPEG image" },
  jpeg: { zh: "JPEG 图像", en: "JPEG image" },
  gif: { zh: "GIF 图像", en: "GIF image" },
  webp: { zh: "WebP 图像", en: "WebP image" },
  svg: { zh: "SVG 图像", en: "SVG image" },
  md: { zh: "Markdown 文档", en: "Markdown document" },
  markdown: { zh: "Markdown 文档", en: "Markdown document" },
  txt: { zh: "文本", en: "Text" },
  log: { zh: "日志", en: "Log" },
  json: { zh: "JSON 文件", en: "JSON file" },
  html: { zh: "HTML 文档", en: "HTML document" },
  htm: { zh: "HTML 文档", en: "HTML document" },
  csv: { zh: "CSV 文件", en: "CSV file" },
  zip: { zh: "ZIP 归档", en: "ZIP archive" },
  mp4: { zh: "MP4 视频", en: "MP4 video" },
  mp3: { zh: "MP3 音频", en: "MP3 audio" },
};

const KIND_LABELS: Record<string, { zh: string; en: string }> = {
  image: { zh: "图像", en: "Image" },
  pdf: { zh: "PDF 文档", en: "PDF document" },
  book: { zh: "电子书", en: "Book" },
  office: { zh: "办公文档", en: "Office document" },
  archive: { zh: "归档", en: "Archive" },
  video: { zh: "视频", en: "Video" },
  audio: { zh: "音频", en: "Audio" },
  csv: { zh: "CSV 文件", en: "CSV file" },
  markdown: { zh: "Markdown 文档", en: "Markdown document" },
  html: { zh: "HTML 文档", en: "HTML document" },
  text: { zh: "文本", en: "Text" },
};

function zhLocale(locale: string): boolean {
  return locale.toLowerCase().startsWith("zh");
}

export function fileListKindLabel(
  entry: Pick<LocalFsEntry, "name" | "path" | "kind">,
  locale: string,
): string {
  const zh = zhLocale(locale);
  if (entry.kind === "directory") return zh ? "文件夹" : "Folder";
  const extension = extensionOfPath(entry.path || entry.name);
  if (!extension) return zh ? "文件" : "File";
  const known = EXTENSION_LABELS[extension];
  if (known) return zh ? known.zh : known.en;
  const preview = previewKindFromExtension(extension);
  const byKind = KIND_LABELS[preview];
  if (byKind && preview !== "unsupported") return zh ? byKind.zh : byKind.en;
  const upper = extension.toUpperCase();
  return zh ? `${upper} 文件` : `${upper} file`;
}
