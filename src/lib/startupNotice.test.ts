import { describe, expect, it } from "vitest";
import { splitStartupNotice } from "./startupNotice";

describe("splitStartupNotice", () => {
  it("separates cleanup failures from catalog restore notices", () => {
    expect(
      splitStartupNotice([
        "connections.json",
        "cleanup-failed:database keychain entry secret-1: locked",
      ]),
    ).toEqual({
      restored: ["connections.json"],
      cleanupFailures: ["database keychain entry secret-1: locked"],
      vaultReset: false,
    });
  });

  it("reports a reset password vault instead of listing it as a restored file", () => {
    expect(splitStartupNotice(["vault-reset", "connections.json"])).toEqual({
      restored: ["connections.json"],
      cleanupFailures: [],
      vaultReset: true,
    });
  });
});
