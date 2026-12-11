import { describe, expect, it } from "vitest";
import { decideSavedHostOpen, savedServerKey } from "./savedHostOpen";

describe("decideSavedHostOpen", () => {
  const serverKey = "wangyunfei@100.89.111.13:22";

  it("connects when no tab matches the server", () => {
    expect(decideSavedHostOpen([], serverKey)).toEqual({ action: "connect" });
    expect(
      decideSavedHostOpen(
        [{ id: "other", server_id: "a@b:22", connectionStatus: "ready" }],
        serverKey,
      ),
    ).toEqual({ action: "connect" });
  });

  it("focuses an in-flight connecting tab for the same server instead of opening another", () => {
    expect(
      decideSavedHostOpen(
        [
          {
            id: "pending:abc",
            server_id: serverKey,
            connectionStatus: "connecting",
          },
        ],
        serverKey,
      ),
    ).toEqual({ action: "focus", tabId: "pending:abc" });
  });

  it("still allows a new session when an existing tab for that server is already ready", () => {
    expect(
      decideSavedHostOpen(
        [{ id: "sess-1", server_id: serverKey, connectionStatus: "ready" }],
        serverKey,
      ),
    ).toEqual({ action: "connect" });
  });

  it("builds the same server key ConnectionPanel uses", () => {
    expect(
      savedServerKey({
        username: "wangyunfei",
        host: "100.89.111.13",
        port: 22,
      }),
    ).toBe(serverKey);
  });
});
