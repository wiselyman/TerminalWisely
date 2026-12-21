/** Stable group ids for the Files / Workbench entry context menu. */
export type LocalFsEntryMenuGroupId =
  | "clipboard"
  | "create"
  | "transfer"
  | "desktop"
  | "open"
  | "archive"
  | "mutate"
  | "info";

export type LocalFsEntryMenuItemId =
  | "copyName"
  | "copyPath"
  | "copy"
  | "cut"
  | "paste"
  | "duplicate"
  | "sendToChat"
  | "newFolder"
  | "newFile"
  | "download"
  | "upload"
  | "sendToRemote"
  | "preview"
  | "openEditor"
  | "runInTerminal"
  | "compress"
  | "extract"
  | "rename"
  | "move"
  | "delete"
  | "viewSize"
  | "addToDesktop";

export type LocalFsEntryMenuFlags = {
  pathKind: "file" | "directory";
  canPaste: boolean;
  hasUpload: boolean;
  hasDownload: boolean;
  hasSendToRemote: boolean;
  hasPreview: boolean;
  hasOpenEditor: boolean;
  hasRunInTerminal: boolean;
  hasCompress: boolean;
  hasExtract: boolean;
  hasNewFile: boolean;
  hasNewFolder: boolean;
  hasViewSize: boolean;
  hasSendToChat: boolean;
};

const GROUP_ORDER: LocalFsEntryMenuGroupId[] = [
  "clipboard",
  "create",
  "transfer",
  "desktop",
  "open",
  "archive",
  "mutate",
  "info",
];

/** Visible item ids for one entry menu, in display order within the group. */
export function itemsForEntryMenuGroup(
  group: LocalFsEntryMenuGroupId,
  flags: LocalFsEntryMenuFlags,
): LocalFsEntryMenuItemId[] {
  switch (group) {
    case "clipboard": {
      const items: LocalFsEntryMenuItemId[] = [
        "copyName",
        "copyPath",
        "copy",
        "cut",
      ];
      if (flags.canPaste) items.push("paste");
      items.push("duplicate");
      if (flags.pathKind === "file" && flags.hasSendToChat) items.push("sendToChat");
      return items;
    }
    case "create": {
      if (flags.pathKind !== "directory") return [];
      const items: LocalFsEntryMenuItemId[] = [];
      if (flags.hasNewFolder) items.push("newFolder");
      if (flags.hasNewFile) items.push("newFile");
      return items;
    }
    case "transfer": {
      const items: LocalFsEntryMenuItemId[] = [];
      if (flags.hasDownload) items.push("download");
      if (flags.pathKind === "directory" && flags.hasUpload) items.push("upload");
      if (flags.hasSendToRemote) items.push("sendToRemote");
      return items;
    }
    case "desktop":
      return flags.pathKind === "directory" ? ["addToDesktop"] : [];
    case "open": {
      if (flags.pathKind !== "file") return [];
      const items: LocalFsEntryMenuItemId[] = [];
      if (flags.hasPreview) items.push("preview");
      if (flags.hasOpenEditor) items.push("openEditor");
      if (flags.hasRunInTerminal) items.push("runInTerminal");
      return items;
    }
    case "archive": {
      const items: LocalFsEntryMenuItemId[] = [];
      if (flags.hasCompress) items.push("compress");
      if (flags.pathKind === "file" && flags.hasExtract) items.push("extract");
      return items;
    }
    case "mutate":
      return ["rename", "move", "delete"];
    case "info":
      return flags.pathKind === "directory" && flags.hasViewSize ? ["viewSize"] : [];
  }
}

/** Non-empty groups in order. Separators belong only between these. */
export function visibleEntryMenuGroups(
  flags: LocalFsEntryMenuFlags,
): Array<{ id: LocalFsEntryMenuGroupId; items: LocalFsEntryMenuItemId[] }> {
  return GROUP_ORDER.map((id) => ({
    id,
    items: itemsForEntryMenuGroup(id, flags),
  })).filter((group) => group.items.length > 0);
}
