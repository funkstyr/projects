import { expect, it } from "vitest";

import type { Market, TradeSymbol } from "@projects/spacetraders-api/query";

import type { PriceRow } from "../market/price-book";
import { marketsToVisit } from "./markets-to-visit";

function price(waypointSymbol: string, symbol: TradeSymbol): PriceRow {
  return {
    id: `${waypointSymbol}|${symbol}`,
    resetDate: "2026-12-06",
    systemSymbol: "X1-T",
    waypointSymbol,
    symbol,
    type: "EXCHANGE",
    tradeVolume: 10,
    supply: "MODERATE",
    purchasePrice: 100,
    sellPrice: 90,
    seenAt: "2026-12-07T10:00:00Z",
  };
}

function good(symbol: TradeSymbol) {
  return { symbol, name: symbol, description: "" };
}

function market(
  symbol: string,
  lists: {
    exports?: Array<TradeSymbol>;
    imports?: Array<TradeSymbol>;
    exchange?: Array<TradeSymbol>;
  },
): Market {
  return {
    symbol,
    exports: (lists.exports ?? []).map(good),
    imports: (lists.imports ?? []).map(good),
    exchange: (lists.exchange ?? []).map(good),
  };
}

const prices = [price("X1-T-A", "FOOD"), price("X1-T-A", "FUEL")];

it("lists an unseen market that trades a priced good, with those goods", () => {
  expect(
    marketsToVisit(prices, [
      market("X1-T-B", { exports: ["FOOD"], imports: ["IRON_ORE"], exchange: ["FUEL"] }),
    ]),
  ).toEqual([{ waypointSymbol: "X1-T-B", systemSymbol: "X1-T", goods: ["FOOD", "FUEL"] }]);
});

it("leaves out a market whose prices are saved, and one trading no priced good", () => {
  expect(
    marketsToVisit(prices, [
      market("X1-T-A", { exports: ["FOOD"] }),
      market("X1-T-C", { imports: ["IRON_ORE"] }),
    ]),
  ).toEqual([]);
});

it("counts a good once however many lists name it", () => {
  expect(
    marketsToVisit(prices, [market("X1-T-B", { exports: ["FOOD"], exchange: ["FOOD"] })])[0]?.goods,
  ).toEqual(["FOOD"]);
});

it("lists the markets trading most priced goods first, then by symbol", () => {
  expect(
    marketsToVisit(prices, [
      market("X1-T-D", { imports: ["FOOD"] }),
      market("X1-T-C", { imports: ["FUEL"] }),
      market("X1-T-B", { exports: ["FOOD", "FUEL"] }),
    ]).map((entry) => entry.waypointSymbol),
  ).toEqual(["X1-T-B", "X1-T-C", "X1-T-D"]);
});
