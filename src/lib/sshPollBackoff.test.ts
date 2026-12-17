import { describe, expect, it } from "vitest";
import { nextSshPollDelayMs, SSH_POLL_BASE_MS } from "./sshPollBackoff";

describe("nextSshPollDelayMs", () => {
  it("keeps the base interval when the last round was fast and load is low", () => {
    expect(nextSshPollDelayMs({ lastDurationMs: 200, load1: 0.2 })).toBe(SSH_POLL_BASE_MS);
  });

  it("stretches when the last round was slow", () => {
    expect(nextSshPollDelayMs({ lastDurationMs: 2_500, load1: 0.5 })).toBeGreaterThanOrEqual(5_000);
  });

  it("stretches further when load is already high", () => {
    expect(nextSshPollDelayMs({ lastDurationMs: 200, load1: 9 })).toBe(15_000);
  });
});
