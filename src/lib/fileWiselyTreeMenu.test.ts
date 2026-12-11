import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");

describe("Workbench tree context menu and deep-nav chrome", () => {
  it("wires LocalFsContextMenu, path breadcrumb, and collapse-all on the Workbench tree", () => {
    const tree = readFileSync(resolve(root, "src/components/desktop/EditorWiselyTree.tsx"), "utf8");
    const menu = readFileSync(resolve(root, "src/components/desktop/useFileWiselyTreeMenu.tsx"), "utf8");
    expect(menu).toContain("LocalFsContextMenu");
    expect(tree).toContain("useFileWiselyTreeMenu");
    expect(tree).toContain("LocalFsPathBreadcrumb");
    expect(tree).toContain("editorwisely-tree-collapse-all");
    expect(tree).toContain("onContextMenu");
  });

  it("exposes collapse-all on the Files tree", () => {
    const treeView = readFileSync(resolve(root, "src/components/LocalFsTreeView.tsx"), "utf8");
    const panel = readFileSync(resolve(root, "src/components/LocalFsPanel.tsx"), "utf8");
    const local = readFileSync(resolve(root, "src/components/desktop/LocalDesktopFileManager.tsx"), "utf8");
    const surface = `${treeView}\n${panel}\n${local}`;
    expect(surface).toContain("local-fs-tree-collapse-all");
  });

  it("uses the same FoldVertical collapse affordance as Workbench, not a raw glyph", () => {
    const panel = readFileSync(resolve(root, "src/components/LocalFsPanel.tsx"), "utf8");
    const local = readFileSync(resolve(root, "src/components/desktop/LocalDesktopFileManager.tsx"), "utf8");
    const tree = readFileSync(resolve(root, "src/components/desktop/EditorWiselyTree.tsx"), "utf8");
    expect(tree).toContain("FoldVertical");
    expect(panel).toContain("FoldVertical");
    expect(local).toContain("FoldVertical");
    expect(panel).not.toContain("⊟");
    expect(local).not.toContain("⊟");
  });
});
