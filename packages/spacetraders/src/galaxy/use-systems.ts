import { useQueries } from "@tanstack/react-query";

import { getSystemOptions } from "@projects/spacetraders-api/query";
import type { System } from "@projects/spacetraders-api/query";

import { publicQuery, STATIC_STALE_MS } from "../ui/public-query";

export type LoadedSystems = {
  // The loaded systems by symbol.
  systems: ReadonlyMap<string, System>;
  // Whether any of them is still loading.
  pending: boolean;
};

type SystemResult = { data?: { data: System } | undefined; isPending: boolean };

// Module-level, so useQueries keeps the result while no query changes.
function loaded(results: ReadonlyArray<SystemResult>): LoadedSystems {
  return {
    systems: new Map(
      results.flatMap((result): Array<[string, System]> =>
        result.data === undefined ? [] : [[result.data.data.symbol, result.data.data]],
      ),
    ),
    pending: results.some((result) => result.isPending),
  };
}

// Each system's details: public, cached for the hour, never paged through the whole galaxy;
// `enabled` false holds them back (a dialog that isn't open).
export function useSystems(symbols: ReadonlyArray<string>, enabled = true): LoadedSystems {
  return useQueries({
    queries: symbols.map((systemSymbol) => ({
      ...publicQuery(getSystemOptions({ path: { systemSymbol } })),
      staleTime: STATIC_STALE_MS,
      enabled,
    })),
    combine: loaded,
  });
}
