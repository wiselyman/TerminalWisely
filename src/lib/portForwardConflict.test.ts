import { describe, expect, it } from "vitest";
import {
  formatPortForwardFailure,
  holderOfLocalPort,
  parsePortForwardError,
  type PortForwardListener,
} from "./portForwardConflict";

const listening: PortForwardListener = {
  kind: "local",
  local_port: 3306,
  session_id: "sess-a",
  server_label: "db-prod",
  remote_host: "127.0.0.1",
  remote_port: 3306,
};

const t = (key: string, options?: Record<string, unknown>) =>
  `${key}:${options?.port}:${options?.holder ?? ""}`;

describe("port forward conflicts", () => {
  it("names the server that already listens on a local port", () => {
    expect(holderOfLocalPort([listening], 3306)?.server_label).toBe("db-prod");
    expect(holderOfLocalPort([listening], 5432)).toBeNull();
    expect(
      holderOfLocalPort(
        [{ ...listening, kind: "remote", local_port: 3000, remote_port: 9000 }],
        3000,
      ),
    ).toBeNull();
  });

  it("parses a held port separately from a port taken by another program", () => {
    expect(parsePortForwardError("ERR_PORT_HELD 3306 db-prod")).toEqual({
      kind: "held",
      port: 3306,
      holder: "db-prod",
    });
    expect(parsePortForwardError("ERR_PORT_BUSY 3306")).toEqual({
      kind: "busy",
      port: 3306,
    });
    expect(parsePortForwardError("Session not found")).toBeNull();
  });

  it("formats the two refusals with the port and the holder", () => {
    expect(formatPortForwardFailure({ kind: "held", port: 3306, holder: "db-prod" }, t)).toBe(
      "portForward.held:3306:db-prod",
    );
    expect(formatPortForwardFailure({ kind: "busy", port: 3306 }, t)).toBe(
      "portForward.busy:3306:",
    );
  });
});
