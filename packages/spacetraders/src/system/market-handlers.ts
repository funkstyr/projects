import { createContext, use } from "react";
import type { Context } from "react";

import type { MarketTradeGood, Ship } from "@projects/spacetraders-api/query";

export type Trade = { good: MarketTradeGood; units: number };

export type MarketHandlers = {
  // The docked ship trading here, if any.
  ship: Ship | undefined;
  busy: boolean;
  onBuy: (trade: Trade) => void;
  onSell: (trade: Trade) => void;
  // The API's message for this good's last failed trade, until its next trade succeeds.
  errorFor: (good: string) => string | undefined;
};

// The goods table's cells are defined once, outside render; the trading ship reaches them here.
export const MarketHandlersContext: Context<MarketHandlers | undefined> = createContext<
  MarketHandlers | undefined
>(undefined);

export function useMarketHandlers(): MarketHandlers {
  const handlers = use(MarketHandlersContext);

  if (handlers === undefined) {
    throw new Error("useMarketHandlers needs a MarketHandlersContext provider");
  }

  return handlers;
}
