import { describe, expect, it } from "vitest";
import { connectAddress } from "./portForwardAddress";

describe("port forward connect address", () => {
  it("gives a local address, a server loopback address, and a socks url", () => {
    expect(connectAddress("local", 3306, 3306)).toBe("127.0.0.1:3306");
    expect(connectAddress("remote", 3000, 9000)).toBe("127.0.0.1:9000");
    expect(connectAddress("dynamic", 1080, 0)).toBe("socks5://127.0.0.1:1080");
  });
});
