import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileWiselyViewForPath } from "./fileWiselyRouting";
import {
  fileWiselyPreviewBase,
  fileWiselyRemoteTab,
  withFileWiselyPreviewMemory,
  type FileWiselyPreviewMemories,
} from "./fileWiselyPreviewSlot";
import { previewTabId } from "../stores/previewTypes";

describe("fileWisely preview memory", () => {
  it("keeps each desktop's path and size probe when another desktop selects a file", () => {
    let memories: FileWiselyPreviewMemories = {};
    memories = withFileWiselyPreviewMemory(memories, "ssh:5090", "/home/a/readme.txt", (current) => ({
      ...current,
      activePath: "/home/user/S171712.zip",
      welcomeTool: null,
      textBytesByPath: { ...current.textBytesByPath, "/home/user/package.deb": 80 },
    }));
    memories = withFileWiselyPreviewMemory(memories, "local", null, (current) => ({
      ...current,
      activePath: "/Users/me/notes.txt",
    }));

    expect(fileWiselyPreviewBase(memories, "ssh:5060", "/etc/hostname").activePath).toBe("/etc/hostname");
    expect(fileWiselyPreviewBase(memories, "ssh:5060", "/etc/hostname").textBytesByPath["/home/user/package.deb"]).toBeUndefined();
    expect(fileWiselyPreviewBase(memories, "ssh:5090", "/ignored").activePath).toBe("/home/user/S171712.zip");
    expect(fileWiselyPreviewBase(memories, "local", "/ignored").activePath).toBe("/Users/me/notes.txt");
    expect(fileWiselyPreviewBase(memories, "ssh:5090", "/ignored").textBytesByPath).toEqual({
      "/home/user/package.deb": 80,
    });
  });

  it("does not treat a zip as unsupported, and does not apply another host's byte probe to it", () => {
    expect(fileWiselyViewForPath("/home/user/S171712.zip")).toBe("preview");
    expect(fileWiselyViewForPath("/home/user/package.deb")).toBe("unsupported");
    expect(fileWiselyViewForPath("/home/user/package.deb", 80)).toBe("editor");
  });

  it("reads a remote preview tab only for that session and path", () => {
    const tabs = [
      { id: previewTabId("5090", "/home/user/S171712.zip"), sessionId: "5090", path: "/home/user/S171712.zip" },
      { id: previewTabId("5060", "/home/user/S171712.zip"), sessionId: "5060", path: "/home/user/S171712.zip" },
    ];
    expect(fileWiselyRemoteTab(tabs, "5060", "/home/user/S171712.zip")?.sessionId).toBe("5060");
    expect(fileWiselyRemoteTab(tabs, "5090", "/var/cache/other.zip")).toBeNull();
    expect(fileWiselyRemoteTab(tabs, "5060", "/home/user/package.deb")).toBeNull();
  });

  it("stores FileWisely preview memory per desktop target", () => {
    const source = readFileSync(resolve(process.cwd(), "src/components/desktop/FileWiselyWindow.tsx"), "utf8");
    expect(source).toContain("fileWiselyPreviewBase");
    expect(source).toContain("withFileWiselyPreviewMemory");
    expect(source).toContain("fileWiselyRemoteTab");
    expect(source).not.toContain("const [activePath, setActivePath]");
  });
});
