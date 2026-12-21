import { describe, expect, it } from "vitest";
import { desktopShortcutKey } from "./desktopShortcutKey";

const tabs = [
  { id: "session-a", server_id: "e2e@10.0.0.5:22" },
  { id: "session-b", server_id: "e2e@10.0.0.5:22" },
  { id: "session-c", server_id: "ops@10.0.0.6:22" },
  { id: "session-blank", server_id: "   " },
  { id: "session-none" },
];

describe("desktopShortcutKey", () => {
  it("keeps the local desktop on a fixed key", () => {
    expect(desktopShortcutKey({ kind: "local" }, tabs)).toBe("local");
  });

  it("gives every connection to the same host the same key, so shortcuts survive reconnecting", () => {
    const first = desktopShortcutKey({ kind: "ssh", sessionId: "session-a" }, tabs);
    const reconnected = desktopShortcutKey({ kind: "ssh", sessionId: "session-b" }, tabs);
    expect(first).toBe(reconnected);
  });

  it("keeps different hosts apart", () => {
    expect(desktopShortcutKey({ kind: "ssh", sessionId: "session-a" }, tabs)).not.toBe(
      desktopShortcutKey({ kind: "ssh", sessionId: "session-c" }, tabs),
    );
  });

  it("falls back to the session when the host identity is unknown", () => {
    expect(desktopShortcutKey({ kind: "ssh", sessionId: "session-blank" }, tabs)).toBe("ssh:session-blank");
    expect(desktopShortcutKey({ kind: "ssh", sessionId: "session-none" }, tabs)).toBe("ssh:session-none");
    expect(desktopShortcutKey({ kind: "ssh", sessionId: "gone" }, tabs)).toBe("ssh:gone");
  });
});
