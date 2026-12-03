/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { localOsId } from "./hostOs";

function stubNavigator(userAgent: string, platform: string) {
  Object.defineProperty(window.navigator, "userAgent", { value: userAgent, configurable: true });
  Object.defineProperty(window.navigator, "platform", { value: platform, configurable: true });
}

describe("localOsId", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports macos with the Apple logo", () => {
    stubNavigator("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36", "MacIntel");
    expect(localOsId()).toBe("macos");
  });

  it("reports windows with the Windows logo", () => {
    stubNavigator("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36", "Win32");
    expect(localOsId()).toBe("windows");
  });

  it("falls back to linux (Tux/Linux) otherwise", () => {
    stubNavigator("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36", "Linux x86_64");
    expect(localOsId()).toBe("linux");
  });
});
