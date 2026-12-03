import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");

describe("Workbench open intent feedback", () => {
  it("fires a synchronous open intent from the tree before async openPath work", () => {
    const tree = readFileSync(resolve(root, "src/components/desktop/EditorWiselyTree.tsx"), "utf8");
    const windowSource = readFileSync(resolve(root, "src/components/desktop/FileWiselyWindow.tsx"), "utf8");
    expect(tree).toContain("onOpenIntent");
    expect(tree).toMatch(/onOpenIntent\?\.\(entry\.path\)/);
    expect(tree).toMatch(/onOpenIntent\?\.\(entry\.path\);[\s\S]*onOpen\(entry\.path\)/);
    expect(windowSource).toContain("onOpenIntent");
    expect(windowSource).toMatch(/onOpenIntent=\{[\s\S]*flushSync/);
  });
});
