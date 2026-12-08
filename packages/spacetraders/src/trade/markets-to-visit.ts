import type { Market } from "@projects/spacetraders-api/query";

import type { PriceRow } from "../market/price-book";
import { systemOfWaypoint } from "../nav/system-of-waypoint";

export type MarketToVisit = {
  waypointSymbol: string;
  systemSymbol: string;
  // The goods it trades that have a saved price elsewhere, alphabetical.
  goods: ReadonlyArray<string>;
};

// Markets worth a visit: their public trade lists (exports, imports, exchange) name a good with a
// saved price, and none of their own prices are saved. Most such goods first, then by symbol.
export function marketsToVisit(
  prices: ReadonlyArray<PriceRow>,
  markets: ReadonlyArray<Market>,
): ReadonlyArray<MarketToVisit> {
  const priced = new Set(prices.map((row) => row.symbol));
  const seen = new Set(prices.map((row) => row.waypointSymbol));

  return markets
    .flatMap((market): Array<MarketToVisit> => {
      if (seen.has(market.symbol)) {
        return [];
      }

      const goods = new Set<string>();

      for (const good of [...market.exports, ...market.imports, ...market.exchange]) {
        if (priced.has(good.symbol)) {
          goods.add(good.symbol);
        }
      }

      return goods.size === 0
        ? []
        : [
            {
              waypointSymbol: market.symbol,
              systemSymbol: systemOfWaypoint(market.symbol),
              goods: [...goods].toSorted(),
            },
          ];
    })
    .toSorted(
      (a, b) => b.goods.length - a.goods.length || a.waypointSymbol.localeCompare(b.waypointSymbol),
    );
}
