import { useQuery } from "@tanstack/react-query";
import type { QueryKey, UseQueryResult } from "@tanstack/react-query";

import { fetchAllPages } from "./fetch-all-pages";
import { SILENT } from "./public-query";

type Page<T> = { data: Array<T>; meta: { total: number; page: number; limit: number } };

export type FetchPage<T> = (page: number, limit: number, signal: AbortSignal) => Promise<Page<T>>;

// Every page of a public list endpoint (page 1, then 2.. one after another), concatenated, as
// one query under `key`, silent (the screen shows the error). /my/* lists go through myQuery
// instead (see allShipsQuery).
export function useAllPages<T>(
  fetchPage: FetchPage<T>,
  key: QueryKey,
  staleTime = 0,
): UseQueryResult<Array<T>> {
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchAllPages((page, limit) => fetchPage(page, limit, signal)),
    staleTime,
    meta: SILENT,
  });
}
