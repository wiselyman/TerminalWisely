import { describe, expect, it } from "vitest";
import { fileTabsChosenByMenu, mergeFileWiselyTabs, nextActivePathAfterClose, storePathToFollow } from "./fileWiselyTabs";

const editor = [
  { id: "e1", path: "/notes/a.txt", dirty: false },
  { id: "e2", path: "/notes/b.txt", dirty: true },
];
const markdown = [
  { id: "m1", path: "/notes/c.md", dirty: false },
  { id: "m2", path: "/notes/d.md", dirty: false },
];
const preview = [
  { id: "p1", path: "/notes/manual.pdf", dirty: false },
  { id: "p2", path: "/notes/photo.png", dirty: false },
];

describe("mergeFileWiselyTabs", () => {
  it("keeps text tabs, then Markdown tabs, then preview tabs", () => {
    expect(mergeFileWiselyTabs(editor, markdown, preview)).toEqual([
      { kind: "editor", id: "e1", path: "/notes/a.txt", dirty: false },
      { kind: "editor", id: "e2", path: "/notes/b.txt", dirty: true },
      { kind: "markdown", id: "m1", path: "/notes/c.md", dirty: false },
      { kind: "markdown", id: "m2", path: "/notes/d.md", dirty: false },
      { kind: "preview", id: "p1", path: "/notes/manual.pdf", dirty: false },
      { kind: "preview", id: "p2", path: "/notes/photo.png", dirty: false },
    ]);
  });
});

describe("nextActivePathAfterClose", () => {
  const tabs = mergeFileWiselyTabs(editor, markdown, preview);
  const active = { editor: "e1", markdown: "m1", preview: "p1" };

  it("stays with another open document of the same kind", () => {
    expect(nextActivePathAfterClose(tabs, { kind: "markdown", id: "m2" }, active)).toBe("/notes/c.md");
    expect(nextActivePathAfterClose(tabs, { kind: "preview", id: "p1" }, active)).toBe("/notes/photo.png");
    expect(nextActivePathAfterClose(tabs, { kind: "editor", id: "e1" }, active)).toBe("/notes/b.txt");
  });

  it("returns to the active text document when the last preview closes", () => {
    const onePreview = tabs.filter((tab) => tab.id !== "p2");
    expect(nextActivePathAfterClose(onePreview, { kind: "preview", id: "p1" }, active)).toBe("/notes/a.txt");
  });

  it("returns to the active Markdown document when no text document remains", () => {
    const markdownAndPreview = tabs.filter((tab) => tab.kind !== "editor" && tab.id !== "p2");
    expect(nextActivePathAfterClose(markdownAndPreview, { kind: "preview", id: "p1" }, active)).toBe("/notes/c.md");
  });

  it("returns null when the closed tab was the only one", () => {
    expect(nextActivePathAfterClose([tabs[0]], { kind: "editor", id: "e1" }, active)).toBeNull();
  });
});

describe("fileTabsChosenByMenu", () => {
  const tabs = mergeFileWiselyTabs(editor, markdown, preview);

  it("closes the tabs on one side or every tab", () => {
    expect(fileTabsChosenByMenu(tabs, 2, "left").closing.map((tab) => tab.id)).toEqual(["e1", "e2"]);
    expect(fileTabsChosenByMenu(tabs, 2, "left").active?.id).toBe("m1");
    expect(fileTabsChosenByMenu(tabs, 2, "right").closing.map((tab) => tab.id)).toEqual(["m2", "p1", "p2"]);
    expect(fileTabsChosenByMenu(tabs, 2, "right").active?.id).toBe("m1");
    expect(fileTabsChosenByMenu(tabs, 2, "others").closing.map((tab) => tab.id)).toEqual(["e1", "e2", "m2", "p1", "p2"]);
    expect(fileTabsChosenByMenu(tabs, 2, "all").closing).toHaveLength(tabs.length);
    expect(fileTabsChosenByMenu(tabs, 2, "all").active).toBeNull();
    expect(fileTabsChosenByMenu(tabs, 0, "left").closing).toEqual([]);
    expect(fileTabsChosenByMenu(tabs, tabs.length - 1, "right").closing).toEqual([]);
  });
});

describe("storePathToFollow", () => {
  it("does not send a preview back to an already open text document", () => {
    expect(storePathToFollow({
      view: "preview",
      activeEditorPath: "/notes/a.txt",
      activeMarkdownPath: null,
      previousEditorPath: "/notes/a.txt",
      previousMarkdownPath: null,
      previousEditorPaths: ["/notes/a.txt"],
      previousMarkdownPaths: [],
    })).toBeNull();
    expect(storePathToFollow({
      view: "preview",
      activeEditorPath: "/notes/b.txt",
      activeMarkdownPath: null,
      previousEditorPath: "/notes/a.txt",
      previousMarkdownPath: null,
      previousEditorPaths: ["/notes/a.txt", "/notes/b.txt"],
      previousMarkdownPaths: [],
    })).toBeNull();
  });

  it("follows a document that opens while a preview is showing", () => {
    expect(storePathToFollow({
      view: "preview",
      activeEditorPath: "/notes/new.txt",
      activeMarkdownPath: "/notes/c.md",
      previousEditorPath: "/notes/a.txt",
      previousMarkdownPath: "/notes/c.md",
      previousEditorPaths: ["/notes/a.txt"],
      previousMarkdownPaths: ["/notes/c.md"],
    })).toBe("/notes/new.txt");
  });

  it("follows the active document of the view that is already showing", () => {
    expect(storePathToFollow({
      view: "editor",
      activeEditorPath: "/notes/b.txt",
      activeMarkdownPath: "/notes/c.md",
      previousEditorPath: "/notes/a.txt",
      previousMarkdownPath: "/notes/c.md",
      previousEditorPaths: ["/notes/a.txt", "/notes/b.txt"],
      previousMarkdownPaths: ["/notes/c.md"],
    })).toBe("/notes/b.txt");
    expect(storePathToFollow({
      view: "markdown",
      activeEditorPath: "/notes/b.txt",
      activeMarkdownPath: "/notes/d.md",
      previousEditorPath: "/notes/b.txt",
      previousMarkdownPath: "/notes/c.md",
      previousEditorPaths: ["/notes/b.txt"],
      previousMarkdownPaths: ["/notes/c.md", "/notes/d.md"],
    })).toBe("/notes/d.md");
  });
});
