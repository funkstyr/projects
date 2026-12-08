import type { Market } from "@projects/spacetraders-api/query";

import { activeAgent, defaultSessionStore } from "../session/session-store";
import { defaultPriceBook, recordMarket } from "./price-book";

// Saves a market response's prices, if it carries them (one of your ships is there), as seen at
// `at`, tagged with the active agent's server reset. False when nothing was saved: no prices in
// the response, or no active agent.
export function saveMarketPrices(market: Market, at: number): boolean {
  const goods = market.tradeGoods;
  const agent = activeAgent(defaultSessionStore());

  if (goods === undefined || agent === undefined) {
    return false;
  }

  recordMarket(
    defaultPriceBook(),
    { waypointSymbol: market.symbol, goods, resetDate: agent.resetDate },
    new Date(at),
  );

  return true;
}
