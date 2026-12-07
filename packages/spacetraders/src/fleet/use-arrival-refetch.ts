import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { getMyShipQueryKey, getMyShipsQueryKey } from "@projects/spacetraders-api/query";
import type { GetMyShipResponse } from "@projects/spacetraders-api/query";

const RETRY_MS = 2000;

// Arrival changes the ship's nav: fetch it (and the fleet list) once. A client clock ahead of the
// server's can ask too early and get the ship still in transit: ask once more, after RETRY_MS.
export function useArrivalRefetch(shipSymbol: string): () => void {
  const client = useQueryClient();

  const retriedFor = useRef<string | undefined>(undefined);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const arrive = useCallback(async () => {
    const queryKey = getMyShipQueryKey({ path: { shipSymbol } });

    void client.invalidateQueries({ queryKey: getMyShipsQueryKey() });

    await client.invalidateQueries({ queryKey });

    const nav = client.getQueryData<GetMyShipResponse>(queryKey)?.data.nav;

    // Unmounted while the refetch ran: nothing is left to arm a timer for.
    if (!mounted.current) {
      return;
    }

    if (nav?.status !== "IN_TRANSIT" || retriedFor.current === nav.route.arrival) {
      return;
    }

    retriedFor.current = nav.route.arrival;

    clearTimeout(timer.current);

    timer.current = setTimeout(() => {
      void client.invalidateQueries({ queryKey });
    }, RETRY_MS);
  }, [client, shipSymbol]);

  return useCallback(() => {
    void arrive();
  }, [arrive]);
}
