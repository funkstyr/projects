import type { PriceRow } from "../market/price-book";

// Buy `good` at `buy`'s market, carry it to `sell`'s and sell it there. Units are one trip's:
// the ship's free cargo, and no more than one transaction at either market (its trade volume),
// before the trade itself moves the prices.
export type TradeRoute = {
  id: string;
  good: string;
  buy: PriceRow;
  sell: PriceRow;
  profitPerUnit: number;
  units: number;
  profit: number;
};

function byRank(a: TradeRoute, b: TradeRoute): number {
  return b.profit - a.profit || b.profitPerUnit - a.profitPerUnit || a.id.localeCompare(b.id);
}

// Every profitable route between two markets in the saved prices, best trip first.
export function rankRoutes(
  prices: ReadonlyArray<PriceRow>,
  freeCargo: number,
): ReadonlyArray<TradeRoute> {
  const byGood = Map.groupBy(prices, (row) => row.symbol);

  const routes = [...byGood].flatMap(([good, rows]) =>
    rows.flatMap((buy) =>
      rows.flatMap((sell) => {
        const profitPerUnit = sell.sellPrice - buy.purchasePrice;

        if (buy.waypointSymbol === sell.waypointSymbol || profitPerUnit <= 0) {
          return [];
        }

        const units = Math.max(0, Math.min(freeCargo, buy.tradeVolume, sell.tradeVolume));

        return [
          {
            id: `${good}|${buy.waypointSymbol}|${sell.waypointSymbol}`,
            good,
            buy,
            sell,
            profitPerUnit,
            units,
            profit: units * profitPerUnit,
          },
        ];
      }),
    ),
  );

  return routes.toSorted(byRank);
}
