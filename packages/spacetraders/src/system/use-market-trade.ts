import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  getMarketQueryKey,
  purchaseCargoMutation,
  sellCargoMutation,
} from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { useShipMutation } from "../fleet/use-ship-mutation";
import type { Trade } from "./market-handlers";

type MarketTrade = {
  handlers: {
    ship: Ship | undefined;
    busy: boolean;
    onBuy: (trade: Trade) => void;
    onSell: (trade: Trade) => void;
  };
  errorMessage: string | undefined;
};

// Buy and sell with `ship` at this market. The ship's cargo and the agent's credits come from
// the response (useShipMutation); the market refetches, since a trade moves its prices.
export function useMarketTrade(
  systemSymbol: string,
  waypointSymbol: string,
  ship: Ship | undefined,
): MarketTrade {
  const client = useQueryClient();

  const shipSymbol = ship?.symbol ?? "";

  const buy = useShipMutation(shipSymbol, purchaseCargoMutation());

  const sell = useShipMutation(shipSymbol, sellCargoMutation());

  const refetchMarket = useCallback(() => {
    void client.invalidateQueries({
      queryKey: getMarketQueryKey({ path: { systemSymbol, waypointSymbol } }),
    });
  }, [client, systemSymbol, waypointSymbol]);

  const { mutate: mutateBuy } = buy;

  const onBuy = useCallback(
    ({ good, units }: Trade) =>
      mutateBuy(
        { path: { shipSymbol }, body: { symbol: good.symbol, units } },
        { onSuccess: refetchMarket },
      ),
    [mutateBuy, refetchMarket, shipSymbol],
  );

  const { mutate: mutateSell } = sell;

  const onSell = useCallback(
    ({ good, units }: Trade) =>
      mutateSell(
        { path: { shipSymbol }, body: { symbol: good.symbol, units } },
        { onSuccess: refetchMarket },
      ),
    [mutateSell, refetchMarket, shipSymbol],
  );

  const busy = buy.isPending || sell.isPending;

  const handlers = useMemo(() => ({ ship, busy, onBuy, onSell }), [busy, onBuy, onSell, ship]);

  return { handlers, errorMessage: buy.errorMessage ?? sell.errorMessage };
}
