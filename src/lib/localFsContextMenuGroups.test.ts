import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  itemsForEntryMenuGroup,
  visibleEntryMenuGroups,
  type LocalFsEntryMenuFlags,
} from "./localFsContextMenuGroups";

const homeFileFlags: LocalFsEntryMenuFlags = {
  pathKind: "file",
  canPaste: false,
  hasUpload: false,
  hasDownload: false,
  hasSendToRemote: false,
  hasPreview: true,
  hasOpenEditor: true,
  hasRunInTerminal: true,
  hasCompress: false,
  hasExtract: false,
  hasNewFile: false,
  hasNewFolder: false,
  hasViewSize: false,
  hasSendToChat: false,
};

const sshDirectoryFlags: LocalFsEntryMenuFlags = {
  pathKind: "directory",
  canPaste: true,
  hasUpload: true,
  hasDownload: true,
  hasSendToRemote: true,
  hasPreview: false,
  hasOpenEditor: false,
  hasRunInTerminal: false,
  hasCompress: true,
  hasExtract: false,
  hasNewFile: true,
  hasNewFolder: true,
  hasViewSize: true,
  hasSendToChat: false,
};

describe("visibleEntryMenuGroups", () => {
  it("keeps Home file menus free of an empty transfer group", () => {
    const groups = visibleEntryMenuGroups(homeFileFlags);
    expect(groups.map((group) => group.id)).toEqual([
      "clipboard",
      "open",
      "mutate",
    ]);
    expect(groups.flatMap((group) => group.items)).toEqual([
      "copyName",
      "copyPath",
      "copy",
      "cut",
      "duplicate",
      "preview",
      "openEditor",
      "runInTerminal",
      "rename",
      "move",
      "delete",
    ]);
  });

  it("orders SSH directory groups as clipboard, create, transfer, desktop, archive, mutate, info", () => {
    const groups = visibleEntryMenuGroups(sshDirectoryFlags);
    expect(groups.map((group) => group.id)).toEqual([
      "clipboard",
      "create",
      "transfer",
      "desktop",
      "archive",
      "mutate",
      "info",
    ]);
    expect(itemsForEntryMenuGroup("desktop", sshDirectoryFlags)).toEqual(["addToDesktop"]);
    expect(itemsForEntryMenuGroup("desktop", homeFileFlags)).toEqual([]);
    expect(itemsForEntryMenuGroup("transfer", sshDirectoryFlags)).toEqual([
      "download",
      "upload",
      "sendToRemote",
    ]);
    expect(itemsForEntryMenuGroup("mutate", sshDirectoryFlags)).toEqual([
      "rename",
      "move",
      "delete",
    ]);
  });
});

describe("LocalFsContextMenu wiring", () => {
  it("renders entry groups through visibleEntryMenuGroups", () => {
    const source = readFileSync(
      resolve(__dirname, "../components/LocalFsContextMenu.tsx"),
      "utf8",
    );
    expect(source).toContain("visibleEntryMenuGroups");
    expect(source).toContain("localFsContextMenuGroups");
  });
});
