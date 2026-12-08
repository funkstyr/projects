import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";
import { filterFn_includesString, functionalUpdate, useTable } from "@tanstack/react-table";
import type { SortingState, Updater } from "@tanstack/react-table";

import { ActiveFilters } from "./active-filters";
import type { ActiveFilter } from "./active-filters";
import { FacetFilters } from "./facet-filters";
import type { FacetGroup } from "./facet-filters";
import { SearchBox } from "./search-box";
import { SortControl } from "./sort-control";
import {
  SEARCH_COLUMN,
  columnLabel,
  facetColumnId,
  filterColumns,
  isFilterColumn,
  sortableColumnIds,
} from "./table-columns";
import type { Facet } from "./table-columns";
import { features } from "./table-features";
import type { StColumn } from "./table-features";
import { TableGrid } from "./table-grid";
import { TablePager } from "./table-pager";
import { useFacets } from "./use-facets";
import { useTableUrlState } from "./use-table-url-state";

export type { Facet } from "./table-columns";

const PAGE_SIZE = 20;

const NO_FACETS: ReadonlyArray<never> = [];

const NO_VALUES: ReadonlyArray<string> = [];

type DataTableProps<T extends object> = {
  data: ReadonlyArray<T>;
  columns: Array<StColumn<T>>;
  emptyText: string;
  getRowHref?: (row: T) => string;
  // What the rows are ("ships"), for the search box: "Search ships".
  name?: string;
  // Keeps search, facets, sort and page in the URL under `<urlKey>.*` (else in memory).
  urlKey?: string;
  // The text the search box matches (any of these, case-insensitive); no search box without it.
  search?: (row: T) => ReadonlyArray<string>;
  facets?: ReadonlyArray<Facet<T>>;
};

export function DataTable<T extends object>({
  data,
  columns,
  emptyText,
  getRowHref,
  name = "rows",
  urlKey,
  search,
  facets = NO_FACETS,
}: DataTableProps<T>): ReactElement {
  const allColumns = useMemo(
    () => [...columns, ...filterColumns(facets, search)],
    [columns, facets, search],
  );

  const facetIds = useMemo(() => facets.map((facet) => facet.id), [facets]);

  const sortIds = useMemo(() => sortableColumnIds(columns), [columns]);

  const [urlState, actions] = useTableUrlState(urlKey, { facetIds, sortIds });

  const { chosen, columnFilters, optionsOf } = useFacets(data, facets, urlState.facets);

  const sorting = useMemo<SortingState>(
    () => (urlState.sort === null ? [] : [urlState.sort]),
    [urlState.sort],
  );

  const columnVisibility = useMemo(
    () =>
      Object.fromEntries(
        allColumns.flatMap((column) =>
          column.id !== undefined && isFilterColumn(column.id) ? [[column.id, false]] : [],
        ),
      ),
    [allColumns],
  );

  const { setSort } = actions;

  const onSortingChange = useCallback(
    (updater: Updater<SortingState>) => setSort(functionalUpdate(updater, sorting)[0] ?? null),
    [setSort, sorting],
  );

  const table = useTable({
    features,
    columns: allColumns,
    data,
    sortDescFirst: false,
    autoResetPageIndex: false,
    globalFilterFn: filterFn_includesString,
    getColumnCanGlobalFilter: (column) => column.id === SEARCH_COLUMN,
    state: {
      sorting,
      columnFilters,
      globalFilter: urlState.query,
      columnVisibility,
      pagination: { pageIndex: urlState.page - 1, pageSize: PAGE_SIZE },
    },
    onSortingChange,
  });

  // A page past the end (a stale or edited URL) shows page 1.
  const shown = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, Math.ceil(shown / PAGE_SIZE));
  const page = urlState.page <= pageCount ? urlState.page : 1;

  const bodyRows =
    page === urlState.page
      ? table.getRowModel().rows
      : table.getPrePaginatedRowModel().rows.slice(0, PAGE_SIZE);

  const sortOptions = useMemo(
    () =>
      table
        .getAllLeafColumns()
        .filter((column) => column.getCanSort())
        .map((column) => ({ value: column.id, label: columnLabel(column) })),
    [table],
  );

  const active = useMemo<Array<ActiveFilter>>(() => {
    const facetFilters = facets.flatMap((facet) =>
      (chosen[facet.id] ?? []).map((value) => ({
        facetId: facet.id,
        value,
        label: `${facet.label}: ${facet.valueLabel?.(value) ?? value}`,
      })),
    );

    return urlState.query === ""
      ? facetFilters
      : [
          { facetId: null, value: urlState.query, label: `Search: ${urlState.query}` },
          ...facetFilters,
        ];
  }, [facets, chosen, urlState.query]);

  const { setQuery, setFacet, setPage, clearFilters } = actions;

  const removeFilter = useCallback(
    (filter: ActiveFilter) => {
      if (filter.facetId === null) {
        setQuery("");
      } else {
        setFacet(
          filter.facetId,
          (chosen[filter.facetId] ?? []).filter((value) => value !== filter.value),
        );
      }
    },
    [setQuery, setFacet, chosen],
  );

  // A facet with no values in the data (still loading, or empty) has no chips to show.
  const groups = facets.flatMap((facet): Array<FacetGroup> => {
    const options = optionsOf(facet, table.getColumn(facetColumnId(facet.id)));

    return options.length === 0
      ? []
      : [{ id: facet.id, label: facet.label, options, chosen: chosen[facet.id] ?? NO_VALUES }];
  });

  const filtering = search !== undefined || facets.length > 0;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {search === undefined ? null : (
        <SearchBox name={name} value={urlState.query} onCommit={setQuery} />
      )}

      {groups.length === 0 ? null : (
        <FacetFilters groups={groups} onChange={setFacet} shown={shown} name={name} />
      )}

      {filtering ? (
        <ActiveFilters
          filters={active}
          shown={shown}
          total={data.length}
          onRemove={removeFilter}
          onClearAll={clearFilters}
        />
      ) : null}

      <SortControl options={sortOptions} sort={urlState.sort} onSort={setSort} />

      <TableGrid table={table} rows={bodyRows} getRowHref={getRowHref} />

      {bodyRows.length === 0 ? <p className="text-muted-foreground text-xs">{emptyText}</p> : null}

      {pageCount > 1 ? <TablePager page={page} pageCount={pageCount} onPage={setPage} /> : null}
    </div>
  );
}
