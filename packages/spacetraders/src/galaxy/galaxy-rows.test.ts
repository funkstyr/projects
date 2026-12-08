import { expect, it } from "vitest";

import type { System } from "@projects/spacetraders-api/query";

import { galaxyRows } from "./galaxy-rows";
import type { KnownSystem } from "./known-systems";

const RESET = "2026-12-06";

function system(symbol: string, x: number, y: number, waypoints = 0): System {
  return {
    symbol,
    sectorSymbol: "X1",
    type: "RED_STAR",
    x,
    y,
    waypoints: Array.from({ length: waypoints }, (_, i) => ({
      symbol: `${symbol}-W${String(i)}`,
      type: "PLANET",
      x: 0,
      y: 0,
      orbitals: [],
    })),
    factions: [],
  };
}

const known = (id: string, ...reasons: KnownSystem["reasons"]): KnownSystem => ({
  id,
  resetDate: RESET,
  reasons,
});

it("joins each known system with its details, its distance from HQ and whether a ship is there", () => {
  const hq = system("X1-HQ", 100, 100, 3);
  const near = system("X1-NEAR", 400, 500, 2);

  const rows = galaxyRows(
    [known("X1-HQ", "hq", "ship"), known("X1-NEAR", "lookup")],
    new Map([
      ["X1-HQ", hq],
      ["X1-NEAR", near],
    ]),
    "X1-HQ",
    new Set(["X1-HQ"]),
  );

  expect(rows).toEqual([
    { symbol: "X1-HQ", reasons: ["hq", "ship"], system: hq, distance: 0, hasShips: true },
    { symbol: "X1-NEAR", reasons: ["lookup"], system: near, distance: 500, hasShips: false },
  ]);
});

it("no details or HQ yet: no system and no distance", () => {
  expect(galaxyRows([known("X1-A", "opened")], new Map(), undefined, new Set())).toEqual([
    {
      symbol: "X1-A",
      reasons: ["opened"],
      system: undefined,
      distance: undefined,
      hasShips: false,
    },
  ]);
});
