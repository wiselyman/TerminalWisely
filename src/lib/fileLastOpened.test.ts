import { beforeEach, describe, expect, it } from "vitest";
import { displayOpenedMs, formatOpenedDate, readFileOpened, recordFileOpened } from "./fileLastOpened";

describe("file last opened", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("keeps local and SSH open times apart and prefers the recorded open time", () => {
    recordFileOpened("local", "/tmp/Docs", 1_700_000_000_000);
    recordFileOpened("ssh:host-1", "/tmp/Docs", 1_800_000_000_000);
    expect(readFileOpened("local", "/tmp/Docs")).toBe(1_700_000_000_000);
    expect(readFileOpened("ssh:host-1", "/tmp/Docs")).toBe(1_800_000_000_000);
    expect(displayOpenedMs("local", {
      name: "Docs",
      path: "/tmp/Docs",
      kind: "directory",
      modified_ms: 1_600_000_000_000,
    })).toBe(1_700_000_000_000);
    expect(displayOpenedMs("local", {
      name: "other",
      path: "/tmp/other",
      kind: "file",
      modified_ms: 1_600_000_000_000,
    })).toBe(1_600_000_000_000);
  });

  it("formats Chinese dates and yesterday", () => {
    const now = new Date(2026, 1, 12, 18, 0, 0).getTime();
    expect(formatOpenedDate(new Date(2026, 1, 10, 14, 37, 0).getTime(), "zh-CN", now)).toBe("2026年2月10日 14:37");
    expect(formatOpenedDate(new Date(2026, 1, 11, 15, 26, 0).getTime(), "zh-CN", now)).toBe("昨天 15:26");
    expect(formatOpenedDate(null, "zh-CN", now)).toBe("—");
  });
});
