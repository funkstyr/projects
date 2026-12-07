import { use, useCallback, useMemo, useState } from "react";

import { SearchContext, applySearchPatch } from "../nav/search-context";
import type { SearchParams, SearchPatch, SearchStore } from "../nav/search-context";
import {
  clearFiltersPatch,
  facetPatch,
  pagePatch,
  queryPatch,
  readTableState,
  sortPatch,
} from "./table-url-state";
import type { TableSort, TableUrlState } from "./table-url-state";

// The table's key prefix when it keeps its state in memory (no URL key).
const LOCAL_PREFIX = "table";

const NO_SEARCH: SearchParams = {};

export type TableUrlActions = {
  setQuery: (query: string) => void;
  setFacet: (facetId: string, values: ReadonlyArray<string>) => void;
  setSort: (sort: TableSort | null) => void;
  setPage: (page: number) => void;
  clearFilters: () => void;
};

// In memory, for tables that don't persist (or without a host seam).
function useLocalStore(): SearchStore {
  const [search, setState] = useState(NO_SEARCH);

  const setSearch = useCallback(
    (patch: SearchPatch) => setState((previous) => applySearchPatch(previous, patch)),
    [],
  );

  return useMemo(() => ({ search, setSearch }), [search, setSearch]);
}

type Keys = { facetIds: ReadonlyArray<string>; sortIds: ReadonlyArray<string> };

// A table's search, facets, sort and page: in the URL under `urlKey` (through the host's seam),
// else in memory. Typing replaces the history entry; chips, sort and paging push one.
export function useTableUrlState(
  urlKey: string | undefined,
  { facetIds, sortIds }: Keys,
): [TableUrlState, TableUrlActions] {
  const shared = use(SearchContext);

  const local = useLocalStore();

  const persisted = urlKey !== undefined && shared !== null;
  const { search, setSearch } = persisted ? shared : local;
  const prefix = urlKey ?? LOCAL_PREFIX;

  const state = useMemo(
    () => readTableState(search, prefix, { facetIds, sortIds }),
    [search, prefix, facetIds, sortIds],
  );

  const actions = useMemo<TableUrlActions>(
    () => ({
      setQuery: (query) => setSearch(queryPatch(prefix, query), { replace: true }),
      setFacet: (facetId, values) =>
        setSearch(facetPatch(prefix, facetId, values), { replace: false }),
      setSort: (sort) => setSearch(sortPatch(prefix, sort), { replace: false }),
      setPage: (page) => setSearch(pagePatch(prefix, page), { replace: false }),
      clearFilters: () => setSearch(clearFiltersPatch(prefix, facetIds), { replace: false }),
    }),
    [setSearch, prefix, facetIds],
  );

  return [state, actions];
}
