import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildHomeHostSections } from "./HomeHostDirectory";
import type { SavedConnection } from "../../types";

const homeCss = readFileSync(resolve(import.meta.dirname, "../../styles/home.css"), "utf8");
const homeDirectory = readFileSync(resolve(import.meta.dirname, "./HomeHostDirectory.tsx"), "utf8");

const host = (id: string, name: string): SavedConnection => ({
  id,
  name,
  username: "ops",
  host: `${name.toLowerCase()}.test`,
  port: 22,
  auth_method: "privatekey",
  has_password: false,
});

describe("Home host directory sections", () => {
  it("shows only configured host groups and preserves host group and entry order", () => {
    const sections = buildHomeHostSections(
      [
        { key: "ops", name: "Operations", hostIds: ["host-b", "host-a"] },
        { key: "__ungrouped__", name: "Ungrouped", hostIds: ["host-c"] },
      ],
      [
        host("host-a", "Alpha"),
        host("host-b", "Beta"),
        host("host-c", "Gamma"),
      ],
    );

    expect(sections).toEqual([
      {
        key: "ops",
        name: "Operations",
        hosts: [
          host("host-b", "Beta"),
          host("host-a", "Alpha"),
        ],
      },
      {
        key: "__ungrouped__",
        name: "Ungrouped",
        hosts: [host("host-c", "Gamma")],
      },
    ]);
  });

  it("shows no synthetic Local section when there are no saved hosts", () => {
    expect(buildHomeHostSections([], [])).toEqual([]);
  });

  it("renders empty groups as a dashed empty-state drop zone, not a bare sentence", () => {
    expect(homeDirectory).toContain("empty-state home-host-section-empty");
    expect(homeCss).toMatch(/\.home-host-section-empty\s*\{[^}]*border:\s*1px dashed/);
    expect(homeCss).toMatch(/\.home-host-section-empty\s*\{[^}]*min-height:\s*56px/);
  });

  it("keeps the directory density contract (dense title, flat card, toolbar summary)", () => {
    expect(homeCss).toMatch(/\.home-host-section h2[^}]*var\(--tw-font-dense\)|\.home-host-section-header h2\s*\{[^}]*var\(--tw-font-dense\)/);
    expect(homeDirectory).toContain("home-host-directory-summary");
  });
});
