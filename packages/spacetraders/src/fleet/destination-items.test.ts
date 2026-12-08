import { expect, it } from "vitest";

import type { Ship, Waypoint } from "@projects/spacetraders-api/query";

import { recordedShip } from "../test/ship-fixtures";
import { destinationItems } from "./destination-items";

const ship = recordedShip();

function waypoint(symbol: string, x: number, y: number): Waypoint {
  return {
    symbol,
    type: "PLANET",
    systemSymbol: "X1-DG43",
    x,
    y,
    orbitals: [],
    traits: [],
    isUnderConstruction: false,
  };
}

const here = waypoint(ship.nav.waypointSymbol, 0, 0);

it("the ship's own waypoint is left out; distance runs from it", () => {
  expect(destinationItems([here, waypoint("X1-DG43-Z9", 36, 0)], ship)).toEqual([
    { value: "X1-DG43-Z9", label: "X1-DG43-Z9 (PLANET) · ~36 fuel · ~40s (est.)", disabled: false },
  ]);
});

it("a ship with no tank flies on no fuel", () => {
  const probe: Ship = { ...ship, fuel: { ...ship.fuel, current: 0, capacity: 0 } };

  expect(destinationItems([here, waypoint("X1-DG43-Z9", 36, 0)], probe)[0]?.label).toBe(
    "X1-DG43-Z9 (PLANET) · no fuel · ~40s (est.)",
  );
});

it("without its own waypoint in the list, distance runs from the route's destination", () => {
  const { x, y } = ship.nav.route.destination;

  expect(destinationItems([waypoint("X1-DG43-Z9", x, y)], ship)[0]?.label).toBe(
    "X1-DG43-Z9 (PLANET) · ~1 fuel · ~16s (est.)",
  );
});
