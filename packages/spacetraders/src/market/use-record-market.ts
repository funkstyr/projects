import { useEffect, useRef } from "react";

import type { Market } from "@projects/spacetraders-api/query";

import { saveMarketPrices } from "./save-market-prices";

// Saves a market's prices once per response that carries them (one of your ships is there):
// when the query's data timestamp moves, not on every render. Tagged with the active agent's
// server reset; with no active agent nothing is saved.
export function useRecordMarket(market: Market | undefined, dataUpdatedAt: number): void {
  const recordedAt = useRef(0);

  useEffect(() => {
    if (market === undefined || dataUpdatedAt === 0 || recordedAt.current === dataUpdatedAt) {
      return;
    }

    if (saveMarketPrices(market, dataUpdatedAt)) {
      recordedAt.current = dataUpdatedAt;
    }
  }, [market, dataUpdatedAt]);
}
