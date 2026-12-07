import type { Market, Ship, ShipCargoItem } from "@projects/spacetraders-api/query";

import { tradeUnits } from "../system/trade-units";

// What Sell does for one cargo stack: the units it sends (the stack up to the market's trade
// volume), or why it can't (no reason while undocked: the button is simply off).
export type CargoSale = { units: number } | { reason: string | undefined };

export type DockedMarket =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "unavailable" }
  | { status: "ready"; market: Market };

export function cargoSale(ship: Ship, item: ShipCargoItem, market: DockedMarket): CargoSale {
  if (ship.nav.status !== "DOCKED") {
    return { reason: undefined };
  }

  if (market.status === "loading") {
    return { reason: "Loading market" };
  }

  if (market.status === "missing") {
    return { reason: "No market here" };
  }

  if (market.status === "unavailable") {
    return { reason: "Market unavailable" };
  }

  const good = market.market.tradeGoods?.find((candidate) => candidate.symbol === item.symbol);

  if (good === undefined) {
    return { reason: "Not traded here" };
  }

  return { units: tradeUnits(ship, good).sell };
}
