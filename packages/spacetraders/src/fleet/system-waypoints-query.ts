import { getSystemWaypoints, getSystemWaypointsQueryKey } from "@projects/spacetraders-api/query";
import type {
  GetSystemWaypointsData,
  GetSystemWaypointsResponse,
  Waypoint,
} from "@projects/spacetraders-api/query";

import { fetchAllPages } from "../ui/fetch-all-pages";
import { SILENT, STATIC_STALE_MS } from "../ui/public-query";

// Server-side filters of the waypoints list.
export type WaypointFilter = Pick<NonNullable<GetSystemWaypointsData["query"]>, "type" | "traits">;

// The all-pages key of a system's waypoints, with the filter (if any) as the query.
export function systemWaypointsKey(systemSymbol: string, filter: WaypointFilter = {}) {
  const options =
    Object.keys(filter).length === 0
      ? { path: { systemSymbol } }
      : { path: { systemSymbol }, query: filter };

  return [...getSystemWaypointsQueryKey(options), "all-pages"] as const;
}

// One page of a system's waypoints, filtered on the server.
export async function fetchWaypointsPage(
  systemSymbol: string,
  filter: WaypointFilter,
  page: number,
  limit: number,
  signal: AbortSignal,
): Promise<GetSystemWaypointsResponse> {
  const { data } = await getSystemWaypoints({
    path: { systemSymbol },
    query: { page, limit, ...filter },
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
      fetchAllPages((page, limit) => fetchWaypointsPage(systemSymbol, {}, page, limit, signal)),
    enabled,
    staleTime: STATIC_STALE_MS,
    meta: SILENT,
  };
}
