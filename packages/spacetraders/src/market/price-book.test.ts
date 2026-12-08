import { expect, it } from "vitest";

import { memoryStorage } from "@projects/local-store/browser-storage";
import type { MarketTradeGood } from "@projects/spacetraders-api/query";

import { createPriceBook, lastSeen, marketPrices, recordMarket } from "./price-book";

const RESET = "2026-12-06";

const MARKET = "X1-DG43-A1";

const food: MarketTradeGood = {
  symbol: "FOOD",
  type: "IMPORT",
  tradeVolume: 81,
  supply: "MODERATE",
  activity: "WEAK",
  purchasePrice: 4442,
  sellPrice: 2131,
};

const fuel: MarketTradeGood = {
  symbol: "FUEL",
  type: "EXCHANGE",
  tradeVolume: 100,
  supply: "HIGH",
  purchasePrice: 72,
  sellPrice: 68,
};

const at = (iso: string) => new Date(iso);

it("saves each good of a market with when it was seen", () => {
  const book = createPriceBook(memoryStorage());

  recordMarket(
    book,
    { waypointSymbol: MARKET, goods: [food, fuel], resetDate: RESET },
    at("2026-12-07T10:00:00Z"),
  );

  // TanStack DB adds its own `$` fields to each row.
  expect(marketPrices(book, RESET)).toMatchObject([
    {
      id: `${MARKET}|FOOD`,
      resetDate: RESET,
      systemSymbol: "X1-DG43",
      waypointSymbol: MARKET,
      symbol: "FOOD",
      type: "IMPORT",
      tradeVolume: 81,
      supply: "MODERATE",
      activity: "WEAK",
      purchasePrice: 4442,
      sellPrice: 2131,
      seenAt: "2026-12-07T10:00:00.000Z",
    },
    {
      id: `${MARKET}|FUEL`,
      resetDate: RESET,
      systemSymbol: "X1-DG43",
      waypointSymbol: MARKET,
      symbol: "FUEL",
      type: "EXCHANGE",
      tradeVolume: 100,
      supply: "HIGH",
      purchasePrice: 72,
      sellPrice: 68,
      seenAt: "2026-12-07T10:00:00.000Z",
    },
  ]);
});

it("a newer sighting replaces the market's rows, goods it no longer lists included", () => {
  const book = createPriceBook(memoryStorage());

  recordMarket(
    book,
    { waypointSymbol: MARKET, goods: [food, fuel], resetDate: RESET },
    at("2026-12-07T10:00:00Z"),
  );
  recordMarket(
    book,
    { waypointSymbol: MARKET, goods: [{ ...food, sellPrice: 2200 }], resetDate: RESET },
    at("2026-12-07T11:00:00Z"),
  );

  const rows = marketPrices(book, RESET);

  expect(rows.map((row) => [row.symbol, row.sellPrice, row.seenAt])).toEqual([
    ["FOOD", 2200, "2026-12-07T11:00:00.000Z"],
  ]);
});

it("an older response never overwrites a newer sighting", () => {
  const book = createPriceBook(memoryStorage());

  recordMarket(
    book,
    { waypointSymbol: MARKET, goods: [food], resetDate: RESET },
    at("2026-12-07T11:00:00Z"),
  );
  recordMarket(
    book,
    { waypointSymbol: MARKET, goods: [{ ...food, sellPrice: 1 }], resetDate: RESET },
    at("2026-12-07T10:00:00Z"),
  );

  expect(marketPrices(book, RESET)[0]?.sellPrice).toBe(2131);
});

it("rows from another server reset are not read, and the next sighting deletes them", () => {
  const book = createPriceBook(memoryStorage());

  recordMarket(
    book,
    { waypointSymbol: MARKET, goods: [food], resetDate: "2026-11-01" },
    at("2026-11-02T10:00:00Z"),
  );

  expect(marketPrices(book, RESET)).toEqual([]);

  recordMarket(
    book,
    { waypointSymbol: "X1-DG43-B7", goods: [fuel], resetDate: RESET },
    at("2026-12-07T10:00:00Z"),
  );

  expect(book.prices.toArray.map((row) => row.id)).toEqual(["X1-DG43-B7|FUEL"]);
});

it("keeps at most the newest rows, dropping the oldest sightings first", () => {
  const book = createPriceBook(memoryStorage(), { maxRows: 3 });

  recordMarket(
    book,
    { waypointSymbol: "X1-A-1", goods: [food, fuel], resetDate: RESET },
    at("2026-12-07T10:00:00Z"),
  );
  recordMarket(
    book,
    { waypointSymbol: "X1-A-2", goods: [food, fuel], resetDate: RESET },
    at("2026-12-07T11:00:00Z"),
  );

  expect(book.prices.toArray.map((row) => row.id).toSorted()).toEqual([
    "X1-A-1|FUEL",
    "X1-A-2|FOOD",
    "X1-A-2|FUEL",
  ]);
});

it("lastSeen is a market's newest sighting under this reset, or undefined", () => {
  const book = createPriceBook(memoryStorage());

  expect(lastSeen(book, MARKET, RESET)).toBeUndefined();

  recordMarket(
    book,
    { waypointSymbol: MARKET, goods: [food], resetDate: RESET },
    at("2026-12-07T10:00:00Z"),
  );

  expect(lastSeen(book, MARKET, RESET)).toBe("2026-12-07T10:00:00.000Z");
  expect(lastSeen(book, MARKET, "2027-01-01")).toBeUndefined();
});

it("prices survive a new book on the same storage", () => {
  const storage = memoryStorage();

  recordMarket(
    createPriceBook(storage),
    { waypointSymbol: MARKET, goods: [food], resetDate: RESET },
    at("2026-12-07T10:00:00Z"),
  );

  expect(marketPrices(createPriceBook(storage), RESET).map((row) => row.symbol)).toEqual(["FOOD"]);
});
