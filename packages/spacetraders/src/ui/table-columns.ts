import type { Column, FilterFn, Row } from "@tanstack/react-table";

import type { StColumn, StFeatures } from "./table-features";

// A multi-select filter: the values a row has (one, or several like a waypoint's traits), shown
// as chips with per-value counts. Values within a facet are OR; facets are AND.
export type Facet<T> = {
  id: string;
  label: string;
  values: (row: T) => ReadonlyArray<string>;
  // The chip text for a value (default: the value).
  valueLabel?: (value: string) => string;
};

// Filter-only columns: hidden, never sorted, never in the cells or headers.
export const SEARCH_COLUMN = "_search";

export function facetColumnId(facetId: string): string {
  return `_facet_${facetId}`;
}

function toSet(values: ReadonlyArray<string>): ReadonlySet<string> {
  return new Set(values);
}

// A row passes when it has any of the chosen values (made a set once per filtering, not per row).
function anyOf<T extends object>(): FilterFn<StFeatures, T> {
  return Object.assign(
    (row: Row<StFeatures, T>, columnId: string, chosen: ReadonlySet<string>) =>
      row.getUniqueValues<string>(columnId).some((value) => chosen.has(value)),
    { resolveFilterValue: toSet },
  );
}

// The hidden columns that carry a table's search text and facet values.
export function filterColumns<T extends object>(
  facets: ReadonlyArray<Facet<T>>,
  search: ((row: T) => ReadonlyArray<string>) | undefined,
): Array<StColumn<T>> {
  const facetColumns: Array<StColumn<T>> = facets.map((facet) => ({
    id: facetColumnId(facet.id),
    header: facet.label,
    accessorFn: (row: T) => facet.values(row).join(","),
    getUniqueValues: (row: T) => facet.values(row),
    filterFn: anyOf<T>(),
    enableSorting: false,
    enableGlobalFilter: false,
  }));

  if (search === undefined) {
    return facetColumns;
  }

  return [
    ...facetColumns,
    {
      id: SEARCH_COLUMN,
      accessorFn: (row: T) => search(row).join(" "),
      enableSorting: false,
      enableColumnFilter: false,
    },
  ];
}

export function isFilterColumn(columnId: string): boolean {
  return columnId === SEARCH_COLUMN || columnId.startsWith("_facet_");
}

// Every value a facet has in the data, sorted (the chips: a value stays while other filters
// count it 0, so a chosen value can always be unchosen).
export function facetValues<T>(data: ReadonlyArray<T>, facet: Facet<T>): ReadonlyArray<string> {
  return [...new Set(data.flatMap((row) => facet.values(row)))].toSorted();
}

// The ids of the columns a header click can sort: accessor columns not opted out (the URL's sort
// is checked against these).
export function sortableColumnIds<T extends object>(
  columns: ReadonlyArray<StColumn<T>>,
): Array<string> {
  return columns.flatMap((column) => {
    if (column.enableSorting === false) {
      return [];
    }

    if ("accessorKey" in column) {
      return [column.id ?? String(column.accessorKey)];
    }

    return "accessorFn" in column && column.id !== undefined ? [column.id] : [];
  });
}

// A column's readable name: its string header, else its id.
export function columnLabel<T extends object>(column: Column<StFeatures, T>): string {
  const header = column.columnDef.header;

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- narrowing the library's string-or-render header
  return typeof header === "string" ? header : column.id;
}
