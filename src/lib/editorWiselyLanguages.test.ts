// @vitest-environment jsdom
import { EditorState } from "@codemirror/state";
import { defaultHighlightStyle, ensureSyntaxTree } from "@codemirror/language";
import { highlightTree } from "@lezer/highlight";
import { describe, expect, it } from "vitest";
import { editorLanguageExtension } from "./editorWiselyLanguages";

const samples: Record<string, string> = {
  c: "int main() { return 0; }",
  shell: "#!/bin/sh\necho \"$HOME\"",
  toml: "name = \"EditorWisely\"\nport = 8080",
  kotlin: "fun main() { println(\"ok\") }",
  swift: "let value = \"ok\"",
  ruby: "def greet; puts \"ok\"; end",
  properties: "app.name=EditorWisely\napp.enabled=true",
  dockerfile: "FROM node:22\nCOPY . /app",
  makefile: "all:\n\t@echo ok",
  cmake: "cmake_minimum_required(VERSION 3.16)\nproject(demo)\n# comment",
  gomod: "module example.com/app\n\ngo 1.22\n\nrequire example.com/dep v1.2.3",
  nginx: "server {\n  listen 80;\n}",
  csharp: "class App { static void Main() {} }",
  objectivecpp: "@interface View\n@end",
  scala: "object App { def main() = 1 }",
  dart: "void main() { print('ok'); }",
  lua: "local value = 1",
  perl: "my $value = 1;",
  protobuf: "message Demo { string name = 1; }",
  diff: "--- a/file\n+++ b/file\n@@ -1 +1 @@\n-old\n+new",
  powershell: "if ($value -eq 1) { return }",
  groovy: "def value = 1",
  less: "body { color: red; }",
  r: "value <- 1",
  julia: "value = 1",
  haskell: "main = print 1",
  clojure: "(def value 1)",
  erlang: "-module(demo).",
  javascript: "const value = 1;",
  go: "package main\nfunc main() {}",
};

describe("EditorWisely syntax highlighting coverage", () => {
  it.each(Object.entries(samples))("parses and highlights %s", (language, doc) => {
    const extension = editorLanguageExtension(language);
    expect(extension, `${language} must have a registered parser`).not.toBeNull();
    const state = EditorState.create({ doc, extensions: [extension!] });
    const tree = ensureSyntaxTree(state, doc.length, 100);
    expect(tree, `${language} must finish parsing the sample`).not.toBeNull();
    const highlighted: string[] = [];
    highlightTree(tree!, defaultHighlightStyle, (_from, _to, classes) => highlighted.push(classes));
    expect(highlighted.some(Boolean), `${language} must produce styled tokens`).toBe(true);
  });

  it("keeps plain text and unknown extensions without a syntax parser", () => {
    expect(editorLanguageExtension("text")).toBeNull();
    expect(editorLanguageExtension("unknown")).toBeNull();
  });
});
