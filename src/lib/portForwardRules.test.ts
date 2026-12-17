import { beforeEach, describe, expect, it } from "vitest";
import {
  loadPortForwardRules,
  parsePort,
  PORT_FORWARD_RULES_KEY,
  resetPortForwardSessionRules,
  savePortForwardRules,
  type PortForwardRule,
} from "./portForwardRules";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

const mysql: PortForwardRule = {
  id: "rule-1",
  name: "MySQL",
  remoteHost: "127.0.0.1",
  remotePort: 3306,
  localPort: 3306,
  kind: "local",
};

describe("port forward rules", () => {
  beforeEach(() => {
    resetPortForwardSessionRules();
  });

  it("keeps rules for one server and leaves another server empty", () => {
    const storage = memoryStorage();
    savePortForwardRules(storage, "me@db-a:22", "sess-a", [mysql]);
    expect(loadPortForwardRules(storage, "me@db-a:22", "sess-a")).toEqual([mysql]);
    expect(loadPortForwardRules(storage, "me@db-b:22", "sess-b")).toEqual([]);
    expect(storage.getItem(PORT_FORWARD_RULES_KEY)).toContain("me@db-a:22");
  });

  it("keeps a connection without a saved server only for that session", () => {
    const storage = memoryStorage();
    savePortForwardRules(storage, "", "sess-adhoc", [mysql]);
    expect(storage.getItem(PORT_FORWARD_RULES_KEY)).toBeNull();
    expect(loadPortForwardRules(storage, "", "sess-adhoc")).toEqual([mysql]);
    expect(loadPortForwardRules(storage, "", "sess-other")).toEqual([]);
  });

  it("returns no rules when stored json is corrupt", () => {
    const storage = memoryStorage();
    storage.setItem(PORT_FORWARD_RULES_KEY, "{");
    expect(loadPortForwardRules(storage, "me@db-a:22", "sess-a")).toEqual([]);
  });

  it("treats a saved rule without kind as a local forward", () => {
    const storage = memoryStorage();
    storage.setItem(
      PORT_FORWARD_RULES_KEY,
      JSON.stringify({
        "me@db-a:22": [
          {
            id: "rule-1",
            name: "MySQL",
            remoteHost: "127.0.0.1",
            remotePort: 3306,
            localPort: 3306,
          },
        ],
      }),
    );
    expect(loadPortForwardRules(storage, "me@db-a:22", "sess-a")[0]).toMatchObject({
      id: "rule-1",
      kind: "local",
    });
  });

  it("accepts ports from 1 to 65535", () => {
    expect(parsePort("3306")).toBe(3306);
    expect(parsePort(" 1 ")).toBe(1);
    expect(parsePort("65535")).toBe(65535);
    expect(parsePort("0")).toBeNull();
    expect(parsePort("65536")).toBeNull();
    expect(parsePort("abc")).toBeNull();
    expect(parsePort("")).toBeNull();
  });
});
