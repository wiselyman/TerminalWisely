import { afterEach, describe, expect, it } from "vitest";
import { flushPreviewEditor, registerPreviewEditorFlush, unregisterPreviewEditorFlush } from "./previewEditorFlush";

describe("preview editor flush", () => {
  afterEach(() => {
    unregisterPreviewEditorFlush("missing-vditor");
    unregisterPreviewEditorFlush("ready");
  });

  it("returns null when the editor flush throws", () => {
    registerPreviewEditorFlush("missing-vditor", () => {
      throw new TypeError("Cannot read properties of undefined (reading 'VditorIRDOM2Md')");
    });
    expect(flushPreviewEditor("missing-vditor")).toBeNull();
  });

  it("returns the editor text when flush succeeds", () => {
    registerPreviewEditorFlush("ready", () => "# First Markdown");
    expect(flushPreviewEditor("ready")).toBe("# First Markdown");
  });
});
