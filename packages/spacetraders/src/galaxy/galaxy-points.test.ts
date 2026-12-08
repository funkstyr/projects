import { expect, it } from "vitest";

import type { System } from "@projects/spacetraders-api/query";

import { galaxyPoints } from "./galaxy-points";
import type { GalaxyRow } from "./galaxy-rows";

function row(symbol: string, x: number, y: number, hasShips: boolean): GalaxyRow {
  const system: System = {
    symbol,
    sectorSymbol: "X1",
    type: "RED_STAR",
    x,
    y,
    waypoints: [],
    factions: [],
  };

  return { symbol, reasons: ["lookup"], system, distance: 0, hasShips };
}

it("every loaded system is a point; HQ and the systems with ships are marked", () => {
  const unloaded: GalaxyRow = { ...row("X1-C", 0, 0, false), system: undefined };

  expect(
    galaxyPoints([row("X1-A", 1, 2, true), row("X1-B", 3, 4, false), unloaded], "X1-A"),
  ).toEqual({
    systems: [
      { systemSymbol: "X1-A", x: 1, y: 2, label: "X1-A (RED_STAR)" },
      { systemSymbol: "X1-B", x: 3, y: 4, label: "X1-B (RED_STAR)" },
    ],
    hq: [{ systemSymbol: "X1-A", x: 1, y: 2, label: "X1-A (RED_STAR), your HQ" }],
    ships: [{ systemSymbol: "X1-A", x: 1, y: 2, label: "X1-A (RED_STAR), your ships" }],
  });
});

it("no HQ known: no HQ mark", () => {
  expect(galaxyPoints([row("X1-A", 1, 2, false)], undefined).hq).toEqual([]);
});
