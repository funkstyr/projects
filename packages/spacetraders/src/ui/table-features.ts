import {
  columnFacetingFeature,
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  tableFeatures,
} from "@tanstack/react-table";
import type { ColumnDef, ColumnHelper } from "@tanstack/react-table";

// The features every SpaceTraders DataTable uses (sorting; search, facets and paging when a table
// asks for them; hidden filter-only columns), and the column helper typed to them.
export const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
  },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  columnFacetingFeature,
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  columnVisibilityFeature,
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

export type StFeatures = typeof features;

// Cell values differ per column, so the value type is open (as in the table library's own helper).
// oxlint-disable-next-line typescript/no-explicit-any
export type StColumn<T extends object> = ColumnDef<StFeatures, T, any>;

export function columnHelper<T extends object>(): ColumnHelper<StFeatures, T> {
  return createColumnHelper<StFeatures, T>();
}
