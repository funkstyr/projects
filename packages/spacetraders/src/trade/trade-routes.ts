import type { PriceRow } from "../market/price-book";

// How a route's ship gets from the buy market to the sell market: within the system, or to
// another system by jump gate or warp drive; `fuel` is the estimate, absent until the
// coordinates to measure it have loaded.
export type RouteTravel = { kind: "navigate" | "jump" | "warp"; fuel?: number };

// Measures the trip from `buy` to `sell`; null drops the route (a system with no known place).
export type MeasureTravel = (buy: PriceRow, sell: PriceRow) => RouteTravel | null;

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
  travel?: RouteTravel;
};

function byRank(a: TradeRoute, b: TradeRoute): number {
  return b.profit - a.profit || b.profitPerUnit - a.profitPerUnit || a.id.localeCompare(b.id);
}

// Every profitable route between two markets in the saved prices, best trip first; with
// `measure`, each carries its travel, and the ones it can't measure are left out.
export function rankRoutes(
  prices: ReadonlyArray<PriceRow>,
  freeCargo: number,
  measure?: MeasureTravel,
): ReadonlyArray<TradeRoute> {
  const byGood = Map.groupBy(prices, (row) => row.symbol);

  const routes = [...byGood].flatMap(([good, rows]) =>
    rows.flatMap((buy) =>
      rows.flatMap((sell) => {
        const profitPerUnit = sell.sellPrice - buy.purchasePrice;

        if (buy.waypointSymbol === sell.waypointSymbol || profitPerUnit <= 0) {
          return [];
        }

        const travel = measure?.(buy, sell);

        if (travel === null) {
          return [];
        }

        const units = Math.max(0, Math.min(freeCargo, buy.tradeVolume, sell.tradeVolume));

        const route: TradeRoute = {
          id: `${good}|${buy.waypointSymbol}|${sell.waypointSymbol}`,
          good,
          buy,
          sell,
          profitPerUnit,
          units,
          profit: units * profitPerUnit,
        };

        if (travel !== undefined) {
          route.travel = travel;
        }

        return [route];
      }),
    ),
  );

  return routes.toSorted(byRank);
}
