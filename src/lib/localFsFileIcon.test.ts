import { describe, expect, it } from "vitest";
import { localFsFileIconKind } from "../components/LocalFsIcons";

describe("local file icon kind", () => {
  it("matches the file's role instead of a single generic document", () => {
    expect(localFsFileIconKind("CMakeLists.txt")).toBe("code");
    expect(localFsFileIconKind("FindOpenCV.cmake")).toBe("code");
    expect(localFsFileIconKind("main.cpp")).toBe("code");
    expect(localFsFileIconKind("project_geometry_config.hpp")).toBe("code");
    expect(localFsFileIconKind("query.sql")).toBe("code");
    expect(localFsFileIconKind("index.html")).toBe("code");
    expect(localFsFileIconKind("app.css")).toBe("code");
    expect(localFsFileIconKind("Dockerfile")).toBe("code");
    expect(localFsFileIconKind("Makefile")).toBe("code");
    expect(localFsFileIconKind("CMakePresets.json")).toBe("config");
    expect(localFsFileIconKind("config.xml")).toBe("config");
    expect(localFsFileIconKind("README.md")).toBe("text");
    expect(localFsFileIconKind("NOTICE.md")).toBe("text");
    expect(localFsFileIconKind("notes.txt")).toBe("text");
    expect(localFsFileIconKind("photo.png")).toBe("image");
    expect(localFsFileIconKind("deploy.sh")).toBe("shell");
    expect(localFsFileIconKind("app.log")).toBe("log");
    expect(localFsFileIconKind("bundle.zip")).toBe("archive");
  });
});
