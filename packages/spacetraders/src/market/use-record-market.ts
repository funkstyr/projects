import { useEffect, useRef } from "react";

import type { Market } from "@projects/spacetraders-api/query";

import { activeAgent, defaultSessionStore } from "../session/session-store";
import { defaultPriceBook, recordMarket } from "./price-book";

// Saves a market's prices once per response that carries them (one of your ships is there):
// when the query's data timestamp moves, not on every render. Tagged with the active agent's
// server reset; with no active agent nothing is saved.
export function useRecordMarket(market: Market | undefined, dataUpdatedAt: number): void {
  const recordedAt = useRef(0);

  useEffect(() => {
    const goods = market?.tradeGoods;

    if (market === undefined || goods === undefined || dataUpdatedAt === 0) {
      return;
    }

    if (recordedAt.current === dataUpdatedAt) {
      return;
    }

    const agent = activeAgent(defaultSessionStore());

    if (agent === undefined) {
      return;
    }

    recordedAt.current = dataUpdatedAt;
    recordMarket(
      defaultPriceBook(),
      { waypointSymbol: market.symbol, goods, resetDate: agent.resetDate },
      new Date(dataUpdatedAt),
    );
  }, [market, dataUpdatedAt]);
}
