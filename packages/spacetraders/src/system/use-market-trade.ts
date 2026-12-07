import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  apiErrorMessage,
  getMarketQueryKey,
  purchaseCargoMutation,
  sellCargoMutation,
} from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { useShipMutation } from "../fleet/use-ship-mutation";
import type { MarketHandlers, Trade } from "./market-handlers";

// A failure belongs to the ship that traded and the good it traded.
function failureKey(shipSymbol: string, good: string): string {
  return `${shipSymbol}/${good}`;
}

// Buy and sell with `ship` at this market. The ship's cargo and the agent's credits come from
// the response (useShipMutation); the market refetches, since a trade moves its prices. A failed
// trade's message is kept per good (errorFor) until that good's next trade succeeds.
export function useMarketTrade(
  systemSymbol: string,
  waypointSymbol: string,
  ship: Ship | undefined,
): MarketHandlers {
  const client = useQueryClient();

  const shipSymbol = ship?.symbol ?? "";

  const buy = useShipMutation(shipSymbol, purchaseCargoMutation());

  const sell = useShipMutation(shipSymbol, sellCargoMutation());

  const [failures, setFailures] = useState<ReadonlyMap<string, string>>(new Map());

  const settle = useCallback(
    (good: string, error: Error | null) => {
      setFailures((old) => {
        const next = new Map(old);
        const key = failureKey(shipSymbol, good);

        if (error === null) {
          next.delete(key);
        } else {
          next.set(key, apiErrorMessage(error));
        }

        return next;
      });
    },
    [shipSymbol],
  );

  const callbacks = useCallback(
    (good: string) => ({
      onSuccess: () => {
        settle(good, null);

        void client.invalidateQueries({
          queryKey: getMarketQueryKey({ path: { systemSymbol, waypointSymbol } }),
        });
      },
      onError: (error: Error) => settle(good, error),
    }),
    [client, settle, systemSymbol, waypointSymbol],
  );

  const { mutate: mutateBuy } = buy;

  const onBuy = useCallback(
    ({ good, units }: Trade) =>
      mutateBuy(
        { path: { shipSymbol }, body: { symbol: good.symbol, units } },
        callbacks(good.symbol),
      ),
    [callbacks, mutateBuy, shipSymbol],
  );

  const { mutate: mutateSell } = sell;

  const onSell = useCallback(
    ({ good, units }: Trade) =>
      mutateSell(
        { path: { shipSymbol }, body: { symbol: good.symbol, units } },
        callbacks(good.symbol),
      ),
    [callbacks, mutateSell, shipSymbol],
  );

  const busy = buy.isPending || sell.isPending;

  const errorFor = useCallback(
    (good: string) => failures.get(failureKey(shipSymbol, good)),
    [failures, shipSymbol],
  );

  return useMemo(
    () => ({ ship, busy, onBuy, onSell, errorFor }),
    [busy, errorFor, onBuy, onSell, ship],
  );
}
