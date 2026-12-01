import { describe, expect, it } from "vitest";
import { openLocalFileInDesktop } from "./localFileOpen";

describe("openLocalFileInDesktop", () => {
  it("opens Markdown and other files through FileWisely", async () => {
    const calls: string[] = [];
    const actions = {
      activateLocalDesktop: () => calls.push("activate-local"),
      openInFileWisely: (path: string) => { calls.push(`filewisely:${path}`); },
    };

    await openLocalFileInDesktop("/tmp/Design.MD", actions);
    await openLocalFileInDesktop("/tmp/settings.conf", actions);

    expect(calls).toEqual([
      "activate-local",
      "filewisely:/tmp/Design.MD",
      "activate-local",
      "filewisely:/tmp/settings.conf",
    ]);
  });
});
