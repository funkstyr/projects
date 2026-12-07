import { skipToken } from "@tanstack/react-query";

// For data that doesn't change within a reset (waypoints).
export const STATIC_STALE_MS = 60 * 60 * 1000;

// Every SpaceTraders screen shows its own query errors (inline, or the wiped notice), so their
// queries are `silent`: the host's app-wide QueryCache onError skips its toast.
export const SILENT = { silent: true } as const;

// A generated public `*Options()` result for useQuery: its optional queryFn becomes skipToken,
// which satisfies exactOptionalPropertyTypes; silent like every SpaceTraders query. /my/* queries
// use myQuery instead.
export function publicQuery<const T extends { queryFn?: unknown }>(options: T) {
  return { ...options, queryFn: options.queryFn ?? skipToken, meta: SILENT };
}
