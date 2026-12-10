import { expect, it } from "vitest";

import type { PriceRow } from "../market/price-book";
import { rankRoutes } from "./trade-routes";
import type { RouteTravel } from "./trade-routes";

function price(
  waypointSymbol: string,
  symbol: string,
  buy: number,
  sell: number,
  volume = 100,
): PriceRow {
  return {
    id: `${waypointSymbol}|${symbol}`,
    resetDate: "2026-12-06",
    systemSymbol: waypointSymbol.split("-").slice(0, 2).join("-"),
    waypointSymbol,
    symbol,
    type: "EXCHANGE",
    tradeVolume: volume,
    supply: "MODERATE",
    purchasePrice: buy,
    sellPrice: sell,
    seenAt: "2026-12-07T10:00:00.000Z",
  };
}

const A = "X1-DG43-A1";
const B = "X1-DG43-B7";
const C = "X1-DG43-C3";

it("a route buys a good where it's cheap and sells it where it pays more", () => {
  const routes = rankRoutes([price(A, "FOOD", 100, 90), price(B, "FOOD", 300, 250)], 40);

  expect(routes).toHaveLength(1);
  expect(routes[0]).toMatchObject({
    id: `FOOD|${A}|${B}`,
    good: "FOOD",
    profitPerUnit: 150,
    units: 40,
    profit: 6000,
  });
  expect(routes[0]?.buy.waypointSymbol).toBe(A);
  expect(routes[0]?.sell.waypointSymbol).toBe(B);
});

it("full-hold units stop at the free cargo and at either market's trade volume", () => {
  const byCargo = rankRoutes([price(A, "FOOD", 100, 90), price(B, "FOOD", 300, 250)], 30);
  const byBuyVolume = rankRoutes([price(A, "FOOD", 100, 90, 10), price(B, "FOOD", 300, 250)], 30);
  const bySellVolume = rankRoutes([price(A, "FOOD", 100, 90), price(B, "FOOD", 300, 250, 5)], 30);

  expect([byCargo, byBuyVolume, bySellVolume].map((routes) => routes[0]?.units)).toEqual([
    30, 10, 5,
  ]);
  expect(bySellVolume[0]?.profit).toBe(750);
});

it("a full hold still lists the route, at no profit for the trip", () => {
  const routes = rankRoutes([price(A, "FOOD", 100, 90), price(B, "FOOD", 300, 250)], 0);

  expect(routes[0]).toMatchObject({ units: 0, profit: 0, profitPerUnit: 150 });
});

it("routes with no profit, or within one market, are left out", () => {
  const routes = rankRoutes(
    [
      price(A, "FOOD", 100, 120),
      price(B, "FOOD", 90, 80),
      price(A, "FUEL", 70, 68),
      price(B, "FUEL", 72, 70),
    ],
    40,
  );

  expect(routes.map((route) => route.id)).toEqual([`FOOD|${B}|${A}`]);
});

it("routes rank by profit for a full hold, then per unit, then a stable id order", () => {
  const routes = rankRoutes(
    [
      price(A, "FOOD", 100, 90),
      price(B, "FOOD", 200, 150),
      price(A, "IRON", 10, 5, 10),
      price(C, "IRON", 2000, 1010, 10),
      price(B, "GOLD", 50, 40),
      price(C, "GOLD", 150, 100),
    ],
    20,
  );

  expect(routes.map((route) => [route.id, route.profit])).toEqual([
    [`IRON|${A}|${C}`, 10_000],
    [`FOOD|${A}|${B}`, 1000],
    [`GOLD|${B}|${C}`, 1000],
  ]);
});

it("each pair of markets trading a good is its own route", () => {
  const routes = rankRoutes(
    [price(A, "FOOD", 100, 90), price(B, "FOOD", 300, 250), price(C, "FOOD", 400, 350)],
    10,
  );

  expect(routes.map((route) => route.id)).toEqual([
    `FOOD|${A}|${C}`,
    `FOOD|${A}|${B}`,
    `FOOD|${B}|${C}`,
  ]);
});

const FAR = "X1-KV7-A1";

// Profit per unit: A→KV7 250, A→B 150, B→KV7 50. What the caller measures: in-system trips at 44 fuel, X1-KV7 a 500-fuel warp, X1-QZ2 unknown.
function travel(buy: PriceRow, sell: PriceRow): RouteTravel | null {
  if (buy.systemSymbol === sell.systemSymbol) {
    return { kind: "navigate", fuel: 44 };
  }

  return [buy, sell].some((row) => row.systemSymbol === "X1-QZ2")
    ? null
    : { kind: "warp", fuel: 500 };
}

it("routes across systems carry their travel kind and fuel, and an unknown system's are dropped", () => {
  const routes = rankRoutes(
    [
      price(A, "FOOD", 100, 90),
      price(B, "FOOD", 300, 250),
      price(FAR, "FOOD", 400, 350),
      price("X1-QZ2-A1", "FOOD", 900, 800),
    ],
    40,
    travel,
  );

  expect(routes.map((route) => [route.id, route.travel])).toEqual([
    [`FOOD|${A}|${FAR}`, { kind: "warp", fuel: 500 }],
    [`FOOD|${A}|${B}`, { kind: "navigate", fuel: 44 }],
    [`FOOD|${B}|${FAR}`, { kind: "warp", fuel: 500 }],
  ]);
});

it("without a travel function every route stays, with no travel", () => {
  const routes = rankRoutes([price(A, "FOOD", 100, 90), price(FAR, "FOOD", 300, 250)], 40);

  expect(routes.map((route) => [route.id, route.travel])).toEqual([
    [`FOOD|${A}|${FAR}`, undefined],
  ]);
});
