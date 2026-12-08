import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";

import { getMarketOptions } from "@projects/spacetraders-api/query";
import type { Market, Waypoint } from "@projects/spacetraders-api/query";

import { systemWaypointsQuery } from "../fleet/system-waypoints-query";
import type { PriceRow } from "../market/price-book";
import { publicQuery, STATIC_STALE_MS } from "../ui/public-query";
import { marketsToVisit } from "./markets-to-visit";
import type { MarketToVisit } from "./markets-to-visit";

type MarketsToVisitState = { markets: ReadonlyArray<MarketToVisit>; pending: boolean };

const isMarketplace = (waypoint: Waypoint): boolean =>
  waypoint.traits.some((trait) => trait.symbol === "MARKETPLACE");

// A marketplace's public answer; its trade lists don't change within a reset.
function publicMarketQuery(waypoint: Waypoint) {
  return {
    ...publicQuery(
      getMarketOptions({
        path: { systemSymbol: waypoint.systemSymbol, waypointSymbol: waypoint.symbol },
      }),
    ),
    staleTime: STATIC_STALE_MS,
  };
}

// Markets worth a visit, from the public trade lists of the systems with saved prices: their
// waypoints, then each marketplace without saved prices. No other system is asked.
export function useMarketsToVisit(prices: ReadonlyArray<PriceRow>): MarketsToVisitState {
  const systems = useMemo(
    () => [...new Set(prices.map((row) => row.systemSymbol))].toSorted(),
    [prices],
  );

  const waypoints = useQueries({
    queries: systems.map((system) => systemWaypointsQuery(system, true)),
  });

  const seen = useMemo(() => new Set(prices.map((row) => row.waypointSymbol)), [prices]);

  const unseen = waypoints
    .flatMap((query) => query.data ?? [])
    .filter((waypoint) => isMarketplace(waypoint) && !seen.has(waypoint.symbol));

  const markets = useQueries({ queries: unseen.map(publicMarketQuery) });

  const loaded = markets.flatMap((query): Array<Market> => (query.data ? [query.data.data] : []));

  return {
    markets: marketsToVisit(prices, loaded),
    pending: [...waypoints, ...markets].some((query) => query.isPending),
  };
}
