import type { Extension } from "@codemirror/state";
import { StreamLanguage } from "@codemirror/language";
import { simpleMode } from "@codemirror/legacy-modes/mode/simple-mode";
import { c, csharp, dart, kotlin, objectiveCpp, scala } from "@codemirror/legacy-modes/mode/clike";
import { clojure } from "@codemirror/legacy-modes/mode/clojure";
import { cmake } from "@codemirror/legacy-modes/mode/cmake";
import { diff } from "@codemirror/legacy-modes/mode/diff";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { erlang } from "@codemirror/legacy-modes/mode/erlang";
import { groovy } from "@codemirror/legacy-modes/mode/groovy";
import { haskell } from "@codemirror/legacy-modes/mode/haskell";
import { julia } from "@codemirror/legacy-modes/mode/julia";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { nginx } from "@codemirror/legacy-modes/mode/nginx";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { protobuf } from "@codemirror/legacy-modes/mode/protobuf";
import { r } from "@codemirror/legacy-modes/mode/r";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { swift } from "@codemirror/legacy-modes/mode/swift";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { yaml } from "@codemirror/lang-yaml";
import { xml } from "@codemirror/lang-xml";
import { rust } from "@codemirror/lang-rust";
import { sql } from "@codemirror/lang-sql";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { go } from "@codemirror/lang-go";
import { php } from "@codemirror/lang-php";
import { sass } from "@codemirror/lang-sass";

const makefile = StreamLanguage.define(simpleMode({
  start: [
    { regex: /#.*/, token: "comment" },
    { regex: /^[A-Za-z0-9_./%-]+(?=\s*::?)/, token: "def" },
    { regex: /\$\([^)]+\)|\$\{[^}]+\}/, token: "variableName" },
    { regex: /\b(?:include|sinclude|-include|export|override|define|endef|vpath)\b/, token: "keyword" },
    { regex: /[:=+?]+/, token: "operator" },
    { regex: /\\./, token: "escape" },
  ],
}));

const gomod = StreamLanguage.define(simpleMode({
  start: [
    { regex: /#.*/, token: "comment" },
    { regex: /\b(?:module|go|require|replace|exclude|retract|toolchain)\b/, token: "keyword" },
    { regex: /\bv?\d+\.\d+(?:\.\d+)?(?:[-+][\w.]+)?\b/, token: "number" },
  ],
}));

const languageExtensions: Record<string, () => Extension> = {
  javascript: () => javascript().extension,
  jsx: () => javascript({ jsx: true }).extension,
  typescript: () => javascript({ typescript: true }).extension,
  tsx: () => javascript({ typescript: true, jsx: true }).extension,
  python: () => python().extension,
  json: () => json().extension,
  markdown: () => markdown().extension,
  html: () => html().extension,
  css: () => css().extension,
  yaml: () => yaml().extension,
  xml: () => xml().extension,
  rust: () => rust().extension,
  sql: () => sql().extension,
  cpp: () => cpp().extension,
  java: () => java().extension,
  go: () => go().extension,
  php: () => php().extension,
  sass: () => sass().extension,
  c: () => StreamLanguage.define(c),
  shell: () => StreamLanguage.define(shell),
  toml: () => StreamLanguage.define(toml),
  kotlin: () => StreamLanguage.define(kotlin),
  swift: () => StreamLanguage.define(swift),
  ruby: () => StreamLanguage.define(ruby),
  properties: () => StreamLanguage.define(properties),
  dockerfile: () => StreamLanguage.define(dockerFile),
  makefile: () => makefile,
  cmake: () => StreamLanguage.define(cmake),
  gomod: () => gomod,
  nginx: () => StreamLanguage.define(nginx),
  csharp: () => StreamLanguage.define(csharp),
  objectivecpp: () => StreamLanguage.define(objectiveCpp),
  scala: () => StreamLanguage.define(scala),
  dart: () => StreamLanguage.define(dart),
  lua: () => StreamLanguage.define(lua),
  perl: () => StreamLanguage.define(perl),
  protobuf: () => StreamLanguage.define(protobuf),
  diff: () => StreamLanguage.define(diff),
  powershell: () => StreamLanguage.define(powerShell),
  groovy: () => StreamLanguage.define(groovy),
  less: () => css().extension,
  r: () => StreamLanguage.define(r),
  julia: () => StreamLanguage.define(julia),
  haskell: () => StreamLanguage.define(haskell),
  clojure: () => StreamLanguage.define(clojure),
  erlang: () => StreamLanguage.define(erlang),
};

export function editorLanguageExtension(language: string): Extension | null {
  return languageExtensions[language]?.() ?? null;
}
