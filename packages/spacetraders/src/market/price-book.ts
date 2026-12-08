import { type } from "arktype";
import type { Type } from "arktype";

import { perStorage } from "@projects/local-store/browser-storage";
import type { StorageApi } from "@projects/local-store/browser-storage";
import { createRowCollection } from "@projects/local-store/row-collection";
import type { RowCollection } from "@projects/local-store/row-collection";
import type { MarketTradeGood } from "@projects/spacetraders-api/query";

import { systemOfWaypoint } from "../nav/system-of-waypoint";

const MAX_ROWS = 2000;

// One good at one market, as a ship last saw it. id is `<waypointSymbol>|<good>`. Shared by every
// agent: markets are the server's, not an agent's. Tagged with the server reset it was seen
// under; another reset's rows describe a galaxy that no longer exists.
export type PriceRow = {
  id: string;
  resetDate: string;
  systemSymbol: string;
  waypointSymbol: string;
  symbol: string;
  type: string;
  tradeVolume: number;
  supply: string;
  activity?: string;
  purchasePrice: number;
  sellPrice: number;
  seenAt: string;
};

const priceSchema: Type<PriceRow> = type({
  id: "string",
  resetDate: "string",
  systemSymbol: "string",
  waypointSymbol: "string",
  symbol: "string",
  type: "string",
  tradeVolume: "number",
  supply: "string",
  "activity?": "string",
  purchasePrice: "number",
  sellPrice: "number",
  seenAt: "string",
});

export type PriceBook = { prices: RowCollection<PriceRow, string>; maxRows: number };

export type MarketSighting = {
  waypointSymbol: string;
  goods: ReadonlyArray<MarketTradeGood>;
  resetDate: string;
};

export function createPriceBook(
  storage: StorageApi,
  options: { maxRows?: number } = {},
): PriceBook {
  return {
    prices: createRowCollection<PriceRow, string>({
      storageKey: "spacetraders:prices",
      storage,
      schema: priceSchema,
    }),
    maxRows: options.maxRows ?? MAX_ROWS,
  };
}

export const defaultPriceBook: () => PriceBook = perStorage((storage) => createPriceBook(storage));

function priceRow(sighting: MarketSighting, good: MarketTradeGood, seenAt: string): PriceRow {
  const row: PriceRow = {
    id: `${sighting.waypointSymbol}|${good.symbol}`,
    resetDate: sighting.resetDate,
    systemSymbol: systemOfWaypoint(sighting.waypointSymbol),
    waypointSymbol: sighting.waypointSymbol,
    symbol: good.symbol,
    type: good.type,
    tradeVolume: good.tradeVolume,
    supply: good.supply,
    purchasePrice: good.purchasePrice,
    sellPrice: good.sellPrice,
    seenAt,
  };

  return good.activity === undefined ? row : { ...row, activity: good.activity };
}

// Replaces the market's rows with this sighting, unless the book already holds a newer one.
// Rows of another reset go, then the oldest sightings beyond the cap. Each collection write
// rewrites the whole stored book, so the sighting is one delete and one insert, never one per row.
export function recordMarket(book: PriceBook, sighting: MarketSighting, seenAt: Date): void {
  const iso = seenAt.toISOString();
  const rows = book.prices.toArray;

  const newer = rows.some(
    (row) =>
      row.waypointSymbol === sighting.waypointSymbol &&
      row.resetDate === sighting.resetDate &&
      row.seenAt > iso,
  );

  if (newer) {
    return;
  }

  const added = sighting.goods.map((good) => priceRow(sighting, good, iso));

  const kept = rows.filter(
    (row) => row.resetDate === sighting.resetDate && row.waypointSymbol !== sighting.waypointSymbol,
  );

  const overCap = [...kept, ...added]
    .toSorted((x, y) => x.seenAt.localeCompare(y.seenAt))
    .slice(0, Math.max(0, kept.length + added.length - book.maxRows));

  const dropped = new Set(overCap.map((row) => row.id));
  const keptIds = new Set(kept.map((row) => row.id));

  const deletes = rows.map((row) => row.id).filter((id) => !keptIds.has(id) || dropped.has(id));
  const inserts = added.filter((row) => !dropped.has(row.id));

  if (deletes.length > 0) {
    book.prices.delete(deletes);
  }

  if (inserts.length > 0) {
    book.prices.insert(inserts);
  }
}

// The rows seen under this reset, by market then good.
export function pricesUnder(
  rows: ReadonlyArray<PriceRow>,
  resetDate: string,
): ReadonlyArray<PriceRow> {
  return rows
    .filter((row) => row.resetDate === resetDate)
    .toSorted((a, b) => a.id.localeCompare(b.id));
}

// Every saved price under this reset, by market then good.
export function marketPrices(book: PriceBook, resetDate: string): ReadonlyArray<PriceRow> {
  return pricesUnder(book.prices.toArray, resetDate);
}

// When a ship last saw this market's prices under this reset.
export function lastSeen(
  book: PriceBook,
  waypointSymbol: string,
  resetDate: string,
): string | undefined {
  return marketPrices(book, resetDate)
    .filter((row) => row.waypointSymbol === waypointSymbol)
    .map((row) => row.seenAt)
    .toSorted()
    .at(-1);
}
