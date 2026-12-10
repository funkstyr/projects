import { expect, it } from "vitest";

import type { PriceRow } from "../market/price-book";
import { measureTravel } from "./route-travel";
import type { TravelPlaces } from "./route-travel";

function market(waypointSymbol: string): PriceRow {
  return {
    id: `${waypointSymbol}|FOOD`,
    resetDate: "2026-12-06",
    systemSymbol: waypointSymbol.split("-").slice(0, 2).join("-"),
    waypointSymbol,
    symbol: "FOOD",
    type: "EXCHANGE",
    tradeVolume: 100,
    supply: "MODERATE",
    purchasePrice: 100,
    sellPrice: 90,
    seenAt: "2026-12-07T10:00:00.000Z",
  };
}

// X1-DG43's A1 and B7 50 apart; X1-KV7 known, 500 from X1-DG43 (its waypoints not loaded);
// X1-QZ2 not known.
const places: TravelPlaces = {
  known: new Set(["X1-DG43", "X1-KV7"]),
  systems: new Map([
    ["X1-DG43", { x: 0, y: 0 }],
    ["X1-KV7", { x: 300, y: 400 }],
  ]),
  waypoints: new Map([
    ["X1-DG43-A1", { x: 0, y: 0 }],
    ["X1-DG43-B7", { x: 30, y: 40 }],
  ]),
  mode: "CRUISE",
};

it("a trip within the system navigates, at fuel for the distance in the ship's flight mode", () => {
  const cruise = measureTravel(places);
  const burn = measureTravel({ ...places, mode: "BURN" });

  expect(cruise(market("X1-DG43-A1"), market("X1-DG43-B7"))).toEqual({
    kind: "navigate",
    fuel: 50,
  });
  expect(burn(market("X1-DG43-A1"), market("X1-DG43-B7"))).toEqual({ kind: "navigate", fuel: 100 });
});

it("a trip to another known system warps, at fuel for the distance between the systems", () => {
  expect(measureTravel(places)(market("X1-DG43-A1"), market("X1-KV7-A1"))).toEqual({
    kind: "warp",
    fuel: 500,
  });
});

it("a trip whose coordinates haven't loaded keeps its kind, with no fuel yet", () => {
  const measure = measureTravel(places);

  expect(measure(market("X1-DG43-A1"), market("X1-DG43-C3"))).toEqual({ kind: "navigate" });
  expect(measure(market("X1-KV7-A1"), market("X1-DG43-A1"))).toEqual({ kind: "warp", fuel: 500 });
  expect(
    measureTravel({ ...places, systems: new Map() })(market("X1-DG43-A1"), market("X1-KV7-A1")),
  ).toEqual({
    kind: "warp",
  });
});

it("a trip to or from a system that isn't known can't be measured", () => {
  const measure = measureTravel(places);

  expect(measure(market("X1-DG43-A1"), market("X1-QZ2-A1"))).toBeNull();
  expect(measure(market("X1-QZ2-A1"), market("X1-DG43-A1"))).toBeNull();
});
