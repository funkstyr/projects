import { getSystemWaypoints, getSystemWaypointsQueryKey } from "@projects/spacetraders-api/query";
import type { Waypoint } from "@projects/spacetraders-api/query";

import { fetchAllPages } from "../ui/fetch-all-pages";

// Every waypoint of a system across all pages, keyed under getSystemWaypoints for that system.
export function systemWaypointsQuery(systemSymbol: string, enabled: boolean) {
  return {
    queryKey: [...getSystemWaypointsQueryKey({ path: { systemSymbol } }), "all-pages"] as const,
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<Array<Waypoint>> =>
      fetchAllPages(async (page, limit) => {
        const { data } = await getSystemWaypoints({
          path: { systemSymbol },
          query: { page, limit },
          signal,
          throwOnError: true,
        });

        return data;
      }),
    enabled,
  };
}
