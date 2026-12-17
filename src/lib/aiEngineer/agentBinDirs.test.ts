import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("../e2eRuntime", () => ({
  isE2eBrowserMode: () => true,
  e2eSidecarUrl: () => "http://sidecar.test",
  e2eSidecarToken: () => "tok",
}));

import { probeRuntime } from "./api";
import { AGENT_KINDS, describeAgentRow, withAgentBinDir } from "./agentBinDirs";

describe("withAgentBinDir", () => {
  it("sets a trimmed directory without touching the others", () => {
    expect(withAgentBinDir({ codex: "/a" }, "cursor", "  /opt/cursor  ")).toEqual({
      codex: "/a",
      cursor: "/opt/cursor",
    });
  });

  it("clears a directory with null or blank input", () => {
    expect(withAgentBinDir({ codex: "/a", claude: "/c" }, "codex", null)).toEqual({ claude: "/c" });
    expect(withAgentBinDir({ codex: "/a" }, "codex", "   ")).toEqual({});
  });

  it("tolerates a missing map and does not mutate its input", () => {
    const input = { codex: "/a" };
    withAgentBinDir(input, "claude", "/c");
    expect(input).toEqual({ codex: "/a" });
    expect(withAgentBinDir(undefined, "claude", "/c")).toEqual({ claude: "/c" });
  });

  it("lists the three local agent CLIs", () => {
    expect([...AGENT_KINDS]).toEqual(["cursor", "codex", "claude"]);
  });
});

describe("probeRuntime install dir", () => {
  afterEach(() => vi.unstubAllGlobals());
  const sidecar = { base_url: "http://sidecar.test", token: "tok", pid: 0 };

  function stubFetch() {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ kind: "codex" })));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("omits dir when none is given", async () => {
    const fetchMock = stubFetch();
    await probeRuntime(sidecar, "codex");
    expect(String((fetchMock.mock.calls as unknown[][])[0][0])).toBe(
      "http://sidecar.test/v1/runtime/probe?kind=codex",
    );
  });

  it("sends dir (even empty = ignore saved) when provided", async () => {
    const fetchMock = stubFetch();
    await probeRuntime(sidecar, "codex", "/opt/codex");
    await probeRuntime(sidecar, "codex", "");
    const urls = (fetchMock.mock.calls as unknown[][]).map((c) => String(c[0]));
    expect(urls[0]).toContain("dir=%2Fopt%2Fcodex");
    expect(urls[1]).toContain("dir=");
    expect(urls[1]).not.toContain("dir=%2F");
  });
});

describe("describeAgentRow", () => {
  const ready = {
    kind: "codex",
    installed: true,
    authenticated: true,
    detail: "ready",
    fake: false,
    binary: "/opt/codex/codex",
    code: "ready",
  };

  it("is checking until a probe arrives", () => {
    expect(describeAgentRow("codex", null, {})).toEqual({
      status: "unknown",
      checking: true,
      binary: "",
      dir: "",
    });
  });

  it("reports status, detected binary and chosen folder", () => {
    expect(describeAgentRow("codex", ready, { codex: "/opt/codex" })).toEqual({
      status: "ready",
      checking: false,
      binary: "/opt/codex/codex",
      dir: "/opt/codex",
    });
  });

  it("flags a missing CLI with no binary", () => {
    const row = describeAgentRow(
      "claude",
      { ...ready, kind: "claude", installed: false, authenticated: false, code: "install_needed", binary: "" },
      {},
    );
    expect(row).toMatchObject({ status: "install_needed", checking: false, binary: "" });
  });

  it("ignores a probe for a different agent", () => {
    expect(describeAgentRow("cursor", ready, {}).checking).toBe(true);
  });
});
