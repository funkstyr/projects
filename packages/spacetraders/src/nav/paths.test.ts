import { describe, expect, it } from "vitest";

import { href } from "./paths";
import type { StPath } from "./paths";
import { systemOfWaypoint } from "./system-of-waypoint";

const cases: Array<[StPath, string]> = [
  [{ to: "overview" }, "/spacetraders"],
  [{ to: "fleet" }, "/spacetraders/fleet"],
  [{ to: "ship", shipSymbol: "A-1" }, "/spacetraders/fleet/A-1"],
  [{ to: "contracts" }, "/spacetraders/contracts"],
  [{ to: "contract", contractId: "c1" }, "/spacetraders/contracts/c1"],
  [{ to: "system", systemSymbol: "X1-DG43" }, "/spacetraders/systems/X1-DG43"],
  [
    { to: "waypoint", systemSymbol: "X1-DG43", waypointSymbol: "X1-DG43-A1" },
    "/spacetraders/systems/X1-DG43/X1-DG43-A1",
  ],
  [{ to: "agents" }, "/spacetraders/agents"],
  [{ to: "agent", agentSymbol: "PRJ" }, "/spacetraders/agents/PRJ"],
  [{ to: "account" }, "/spacetraders/account"],
];

describe("href", () => {
  it.each(cases)("maps %j to %s", (path, expected) => {
    expect(href(path)).toBe(expected);
  });

  it("encodes symbols", () => {
    expect(href({ to: "ship", shipSymbol: "a/b c" })).toBe("/spacetraders/fleet/a%2Fb%20c");
  });
});

it("systemOfWaypoint takes the sector and system parts", () => {
  expect(systemOfWaypoint("X1-DG43-A1")).toBe("X1-DG43");
});
