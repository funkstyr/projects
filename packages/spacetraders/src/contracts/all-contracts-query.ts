import { getContracts, getContractsQueryKey } from "@projects/spacetraders-api/query";
import type { Contract } from "@projects/spacetraders-api/query";

import { myQuery } from "../session/reset";
import { fetchAllPages } from "../ui/fetch-all-pages";

export const ALL_CONTRACTS_KEY = [...getContractsQueryKey(), "all-pages"] as const;

// Every contract across all pages of GET /my/contracts, keyed under getContracts.
export function allContractsQuery() {
  return myQuery({
    queryKey: ALL_CONTRACTS_KEY,
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<Array<Contract>> =>
      fetchAllPages(async (page, limit) => {
        const { data } = await getContracts({ query: { page, limit }, signal, throwOnError: true });

        return data;
      }),
  });
}
