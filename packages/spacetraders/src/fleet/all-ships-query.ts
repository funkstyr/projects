import { getMyShips, getMyShipsQueryKey } from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { myQuery } from "../session/reset";
import { fetchAllPages } from "../ui/fetch-all-pages";

export const ALL_SHIPS_KEY = [...getMyShipsQueryKey(), "all-pages"] as const;

// Every ship across all pages of GET /my/ships. Keyed under getMyShips, so invalidating
// getMyShipsQueryKey() refetches it.
export function allShipsQuery() {
  return myQuery({
    queryKey: ALL_SHIPS_KEY,
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<Array<Ship>> =>
      fetchAllPages(async (page, limit) => {
        const { data } = await getMyShips({ query: { page, limit }, signal, throwOnError: true });

        return data;
      }),
  });
}
