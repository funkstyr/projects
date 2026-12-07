import { getSystemWaypoints, getSystemWaypointsQueryKey } from "@projects/spacetraders-api/query";
import type { GetSystemWaypointsResponse, Waypoint } from "@projects/spacetraders-api/query";

import { fetchAllPages } from "../ui/fetch-all-pages";
import { SILENT, STATIC_STALE_MS } from "../ui/public-query";

// The all-pages key of a system's waypoints.
export function systemWaypointsKey(systemSymbol: string) {
  return [...getSystemWaypointsQueryKey({ path: { systemSymbol } }), "all-pages"] as const;
}

// One page of a system's waypoints.
export async function fetchWaypointsPage(
  systemSymbol: string,
  page: number,
  limit: number,
  signal: AbortSignal,
): Promise<GetSystemWaypointsResponse> {
  const { data } = await getSystemWaypoints({
    path: { systemSymbol },
    query: { page, limit },
    signal,
    throwOnError: true,
  });

  return data;
}

// Every waypoint of a system across all pages, keyed under getSystemWaypoints for that system;
// waypoints don't change within a reset.
export function systemWaypointsQuery(systemSymbol: string, enabled: boolean) {
  return {
    queryKey: systemWaypointsKey(systemSymbol),
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<Array<Waypoint>> =>
      fetchAllPages((page, limit) => fetchWaypointsPage(systemSymbol, page, limit, signal)),
    enabled,
    staleTime: STATIC_STALE_MS,
    meta: SILENT,
  };
}
