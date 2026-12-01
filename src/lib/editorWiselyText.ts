export const EDITOR_WISELY_MAX_BYTES = 2 * 1024 * 1024;

export type TextFormat = { bom: boolean; newline: "\n" | "\r\n" };

export function decodeEditorText(bytes: Uint8Array): { text: string; format: TextFormat } {
  if (bytes.byteLength > EDITOR_WISELY_MAX_BYTES) throw new Error("file_too_large");
  if (bytes.some((byte) => byte === 0 || (byte < 0x20 && byte !== 0x09 && byte !== 0x0a && byte !== 0x0c && byte !== 0x0d) || byte === 0x7f)) {
    throw new Error("binary_file");
  }
  const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  const payload = bom ? bytes.subarray(3) : bytes;
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(payload); }
  catch { throw new Error("unsupported_encoding"); }
  return { text: text.replace(/\r\n/g, "\n"), format: { bom, newline: /\r\n/.test(text) ? "\r\n" : "\n" } };
}

export function encodeEditorText(text: string, format: TextFormat): Uint8Array {
  const normalized = format.newline === "\r\n" ? text.replace(/\r?\n/g, "\r\n") : text.replace(/\r\n/g, "\n");
  const body = new TextEncoder().encode(normalized);
  if (!format.bom) return body;
  const result = new Uint8Array(body.length + 3);
  result.set([0xef, 0xbb, 0xbf]); result.set(body, 3);
  return result;
}

const modes: Record<string, string> = {
  c: "c", h: "cpp", cc: "cpp", hh: "cpp", cpp: "cpp", hpp: "cpp", hxx: "cpp", cxx: "cpp", rs: "rust", py: "python",
  js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "jsx", ts: "typescript", mts: "typescript", cts: "typescript", tsx: "tsx", json: "json", md: "markdown",
  html: "html", css: "css", sass: "sass", scss: "sass", xml: "xml", yaml: "yaml", yml: "yaml", toml: "toml",
  sh: "shell", bash: "shell", zsh: "shell", fish: "shell", ksh: "shell", sql: "sql", go: "go", java: "java", kt: "kotlin",
  swift: "swift", rb: "ruby", php: "php", ini: "properties", conf: "properties", txt: "text",
  log: "text", env: "properties", dockerfile: "dockerfile",
  cmake: "cmake", mk: "makefile", cfg: "properties", properties: "properties", editorconfig: "properties",
  cs: "csharp", mm: "objectivecpp", scala: "scala", dart: "dart", lua: "lua", pl: "perl", pm: "perl",
  proto: "protobuf", diff: "diff", patch: "diff", ps1: "powershell", psm1: "powershell", gradle: "groovy",
  kts: "kotlin", less: "less", mdx: "markdown", plist: "xml", ipynb: "json", r: "r", jl: "julia",
  hs: "haskell", clj: "clojure", cljs: "clojure", groovy: "groovy", erl: "erlang", hrl: "erlang",
};

const basenames: Record<string, string> = {
  "cmakelists.txt": "cmake",
  makefile: "makefile",
  gnumakefile: "makefile",
  dockerfile: "dockerfile",
  containerfile: "dockerfile",
  "go.mod": "gomod",
  "cargo.lock": "toml",
  gemfile: "ruby",
  rakefile: "ruby",
  podfile: "ruby",
  fastfile: "ruby",
  brewfile: "ruby",
  vagrantfile: "ruby",
  "nginx.conf": "nginx",
  ".env": "properties",
  ".editorconfig": "properties",
};

/** Language from the existing name table. Unknown names return null instead of a plain-text fallback. */
export function recognizedEditorLanguage(path: string): string | null {
  const base = path.split(/[\\/]/).pop()?.toLowerCase() ?? "";
  const named = basenames[base];
  if (named) return named;
  if (base.startsWith("dockerfile.") || base.startsWith("containerfile.")) return "dockerfile";
  if (base.startsWith(".env.")) return "properties";
  const extension = base.split(".").pop() ?? "";
  return extension in modes ? modes[extension] : null;
}

export function editorLanguageForPath(path: string): string {
  return recognizedEditorLanguage(path) ?? "text";
}
