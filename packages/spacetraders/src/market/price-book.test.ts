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

// Every write rewrites the whole stored book, so one sighting must cost a bounded number of
// writes however many rows it drops or adds (#400 review: per-row writes froze the tab).
function countingStorage() {
  const inner = memoryStorage();
  const counter = { writes: 0 };

  const storage = {
    ...inner,
    setItem: (key: string, value: string) => {
      counter.writes += 1;
      inner.setItem(key, value);
    },
  };

  return { storage, counter };
}

const TWENTY_GOODS: ReadonlyArray<MarketTradeGood["symbol"]> = [
  "FOOD",
  "FUEL",
  "IRON",
  "IRON_ORE",
  "COPPER",
  "COPPER_ORE",
  "ALUMINUM",
  "ALUMINUM_ORE",
  "SILVER",
  "SILVER_ORE",
  "GOLD",
  "GOLD_ORE",
  "PLATINUM",
  "PLATINUM_ORE",
  "DIAMONDS",
  "URANITE",
  "URANITE_ORE",
  "MERITIUM",
  "MERITIUM_ORE",
  "HYDROCARBON",
];

const twentyGoods: Array<MarketTradeGood> = TWENTY_GOODS.map((symbol) => ({
  symbol,
  type: "EXCHANGE",
  tradeVolume: 100,
  supply: "HIGH",
  purchasePrice: 72,
  sellPrice: 68,
}));

it("one sighting writes the stored book at most twice, however many rows change", () => {
  const { storage, counter } = countingStorage();
  const book = createPriceBook(storage, { maxRows: 1000 });

  for (let market = 0; market < 60; market++) {
    recordMarket(
      book,
      { waypointSymbol: `X1-A-${market}`, goods: twentyGoods, resetDate: RESET },
      new Date(Date.parse("2026-12-07T10:00:00Z") + market * 1000),
    );
  }

  expect(book.prices.size).toBe(1000);

  counter.writes = 0;
  recordMarket(
    book,
    { waypointSymbol: "X1-A-0", goods: twentyGoods, resetDate: RESET },
    at("2026-12-07T12:00:00Z"),
  );

  expect(counter.writes).toBeLessThanOrEqual(2);

  counter.writes = 0;
  recordMarket(
    book,
    { waypointSymbol: "X1-B-1", goods: twentyGoods, resetDate: "2027-01-01" },
    at("2027-01-02T10:00:00Z"),
  );

  expect(counter.writes).toBeLessThanOrEqual(2);
  expect(book.prices.size).toBe(20);
  expect(marketPrices(book, "2027-01-01")).toHaveLength(20);
});
