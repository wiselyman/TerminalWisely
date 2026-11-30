import { describe, expect, it } from "vitest";
import { decodeEditorText, editorLanguageForPath, encodeEditorText } from "./editorWiselyText";

describe("EditorWisely text formats", () => {
  it("round trips UTF-8 BOM and CRLF while exposing normalized editor text", () => {
    const original = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("one\r\ntwo\r\n")]);
    const decoded = decodeEditorText(original);
    expect(decoded).toEqual({ text: "one\ntwo\n", format: { bom: true, newline: "\r\n" } });
    expect(encodeEditorText(decoded.text, decoded.format)).toEqual(original);
  });
  it("rejects binary, invalid UTF-8, and oversized content", () => {
    expect(() => decodeEditorText(new Uint8Array([97, 0, 98]))).toThrow("binary_file");
    expect(() => decodeEditorText(new Uint8Array([97, 1, 98]))).toThrow("binary_file");
    expect(() => decodeEditorText(new Uint8Array([0xff]))).toThrow("unsupported_encoding");
    expect(() => decodeEditorText(new Uint8Array(2 * 1024 * 1024 + 1))).toThrow("file_too_large");
  });
  it("maps common source paths to editor languages", () => {
    expect(editorLanguageForPath("/tmp/main.tsx")).toBe("tsx");
    expect(editorLanguageForPath("Dockerfile")).toBe("dockerfile");
    expect(editorLanguageForPath("/tmp/deploy.sh")).toBe("shell");
    expect(editorLanguageForPath("/tmp/go.mod")).toBe("gomod");
    expect(editorLanguageForPath("/tmp/main.c")).toBe("c");
    expect(editorLanguageForPath("/tmp/main.cxx")).toBe("cpp");
    expect(editorLanguageForPath("/tmp/app.mjs")).toBe("javascript");
    expect(editorLanguageForPath("/tmp/app.cts")).toBe("typescript");
    expect(editorLanguageForPath("/tmp/theme.sass")).toBe("sass");
    expect(editorLanguageForPath("/tmp/run.fish")).toBe("shell");
    expect(editorLanguageForPath("/tmp/config.toml")).toBe("toml");
    expect(editorLanguageForPath("/tmp/Makefile")).toBe("makefile");
    expect(editorLanguageForPath("notes.unknown")).toBe("text");
    expect(editorLanguageForPath("Dockerfile.dev")).toBe("dockerfile");
    expect(editorLanguageForPath("FindOpenCV.cmake")).toBe("cmake");
    expect(editorLanguageForPath("/work/CMakeLists.txt")).toBe("cmake");
    expect(editorLanguageForPath("/work/src/rules.mk")).toBe("makefile");
    expect(editorLanguageForPath("Containerfile")).toBe("dockerfile");
    expect(editorLanguageForPath("/work/Cargo.lock")).toBe("toml");
    expect(editorLanguageForPath("Gemfile")).toBe("ruby");
    expect(editorLanguageForPath("Rakefile")).toBe("ruby");
    expect(editorLanguageForPath("Podfile")).toBe("ruby");
    expect(editorLanguageForPath("Fastfile")).toBe("ruby");
    expect(editorLanguageForPath("Brewfile")).toBe("ruby");
    expect(editorLanguageForPath("Vagrantfile")).toBe("ruby");
    expect(editorLanguageForPath("/work/.env")).toBe("properties");
    expect(editorLanguageForPath("/work/.env.local")).toBe("properties");
    expect(editorLanguageForPath("/etc/nginx.conf")).toBe("nginx");
    expect(editorLanguageForPath("/work/app.cfg")).toBe("properties");
    expect(editorLanguageForPath("/work/app.properties")).toBe("properties");
    expect(editorLanguageForPath("/work/.editorconfig")).toBe("properties");
    expect(editorLanguageForPath("/work/Program.cs")).toBe("csharp");
    expect(editorLanguageForPath("/work/View.mm")).toBe("objectivecpp");
    expect(editorLanguageForPath("/work/App.scala")).toBe("scala");
    expect(editorLanguageForPath("/work/main.dart")).toBe("dart");
    expect(editorLanguageForPath("/work/init.lua")).toBe("lua");
    expect(editorLanguageForPath("/work/app.pl")).toBe("perl");
    expect(editorLanguageForPath("/work/app.pm")).toBe("perl");
    expect(editorLanguageForPath("/work/api.proto")).toBe("protobuf");
    expect(editorLanguageForPath("/work/change.diff")).toBe("diff");
    expect(editorLanguageForPath("/work/change.patch")).toBe("diff");
    expect(editorLanguageForPath("/work/setup.ps1")).toBe("powershell");
    expect(editorLanguageForPath("/work/setup.psm1")).toBe("powershell");
    expect(editorLanguageForPath("/work/build.gradle")).toBe("groovy");
    expect(editorLanguageForPath("/work/build.gradle.kts")).toBe("kotlin");
    expect(editorLanguageForPath("/work/theme.less")).toBe("less");
    expect(editorLanguageForPath("/work/page.mdx")).toBe("markdown");
    expect(editorLanguageForPath("/work/Info.plist")).toBe("xml");
    expect(editorLanguageForPath("/work/notebook.ipynb")).toBe("json");
    expect(editorLanguageForPath("/work/plot.r")).toBe("r");
    expect(editorLanguageForPath("/work/main.jl")).toBe("julia");
    expect(editorLanguageForPath("/work/Main.hs")).toBe("haskell");
    expect(editorLanguageForPath("/work/core.clj")).toBe("clojure");
    expect(editorLanguageForPath("/work/core.cljs")).toBe("clojure");
    expect(editorLanguageForPath("/work/build.groovy")).toBe("groovy");
    expect(editorLanguageForPath("/work/server.erl")).toBe("erlang");
    expect(editorLanguageForPath("/work/server.hrl")).toBe("erlang");
    expect(editorLanguageForPath("/work/include/project_geometry_config.hpp")).toBe("cpp");
    expect(editorLanguageForPath("/work/requirements.txt")).toBe("text");
    expect(editorLanguageForPath("/work/go.sum")).toBe("text");
    expect(editorLanguageForPath("/work/View.m")).toBe("text");
  });
  it("opens Docker and CMake content as plain text regardless of filename", () => {
    expect(decodeEditorText(new TextEncoder().encode("FROM alpine:latest\nRUN echo ready\n")).text)
      .toBe("FROM alpine:latest\nRUN echo ready\n");
    expect(decodeEditorText(new TextEncoder().encode("cmake_minimum_required(VERSION 3.20)\n")).text)
      .toBe("cmake_minimum_required(VERSION 3.20)\n");
  });
});
