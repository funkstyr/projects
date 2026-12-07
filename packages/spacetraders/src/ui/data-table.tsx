import { use, useCallback, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { Column, ColumnDef, ColumnHelper, SortingState } from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";

import { cn } from "@projects/core-ui/utils";

import { LinkContext } from "../nav/link-context";
import { ALL, FilterBar } from "./filter-bar";
import type { Filter } from "./filter-bar";
import { SortControl } from "./sort-control";
import type { SortState } from "./sort-control";

export type { Filter } from "./filter-bar";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
  },
});

type StFeatures = typeof features;

// Cell values differ per column, so the value type is open (as in the table library's own helper).
// oxlint-disable-next-line typescript/no-explicit-any
type StColumn<T extends object> = ColumnDef<StFeatures, T, any>;

export function columnHelper<T extends object>(): ColumnHelper<StFeatures, T> {
  return createColumnHelper<StFeatures, T>();
}

type DataTableProps<T extends object> = {
  data: ReadonlyArray<T>;
  columns: Array<StColumn<T>>;
  emptyText: string;
  getRowHref?: (row: T) => string;
  filters?: ReadonlyArray<Filter<T>>;
};

function ariaSort(sorted: false | "asc" | "desc"): "none" | "ascending" | "descending" {
  if (sorted === "asc") {
    return "ascending";
  }

  if (sorted === "desc") {
    return "descending";
  }

  return "none";
}

function SortIcon({ sorted }: { sorted: false | "asc" | "desc" }): ReactElement {
  if (sorted === "asc") {
    return <ArrowUpIcon aria-hidden="true" className="size-3" />;
  }

  if (sorted === "desc") {
    return <ArrowDownIcon aria-hidden="true" className="size-3" />;
  }

  return <ArrowUpDownIcon aria-hidden="true" className="size-3 opacity-40" />;
}

// A column's readable name: its string header, else its id.
function columnLabel<T extends object>(column: Column<StFeatures, T>): string {
  const header = column.columnDef.header;

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- narrowing the library's string-or-render header
  return typeof header === "string" ? header : column.id;
}

function HrefLink({ href, children }: { href: string; children: ReactNode }): ReactElement {
  const renderLink = use(LinkContext);

  return renderLink({ href, className: "underline-offset-2 hover:underline", children });
}

export function DataTable<T extends object>({
  data,
  columns,
  emptyText,
  getRowHref,
  filters,
}: DataTableProps<T>): ReactElement {
  const [values, setValues] = useState<Record<string, string>>({});

  const rows = useMemo(
    () =>
      data.filter((row) =>
        (filters ?? []).every((filter) => {
          const value = values[filter.id] ?? ALL;

          return value === ALL || filter.match(row, value);
        }),
      ),
    [data, filters, values],
  );

  const setFilter = useCallback(
    (id: string, value: string) => setValues((prev) => ({ ...prev, [id]: value })),
    [],
  );

  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useTable({
    features,
    columns,
    data: rows,
    sortDescFirst: false,
    state: { sorting },
    onSortingChange: setSorting,
  });

  const sortOptions = useMemo(
    () =>
      table
        .getAllLeafColumns()
        .filter((column) => column.getCanSort())
        .map((column) => ({ value: column.id, label: columnLabel(column) })),
    [table],
  );

  const sort = useMemo<SortState>(() => {
    const first = sorting[0];

    return first === undefined ? null : { id: first.id, desc: first.desc };
  }, [sorting]);

  const applySort = useCallback((next: SortState) => setSorting(next === null ? [] : [next]), []);

  const headerGroups = table.getHeaderGroups();
  const bodyRows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-3">
      {filters !== undefined && filters.length > 0 ? (
        <FilterBar filters={filters} values={values} onChange={setFilter} />
      ) : null}

      <SortControl options={sortOptions} sort={sort} onSort={applySort} />

      <table className="block w-full text-left text-xs sm:table">
        <thead className="hidden sm:table-header-group">
          {headerGroups.map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted();

                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={ariaSort(sorted)}
                    className="border-b px-2 py-1.5 font-medium"
                  >
                    <button
                      type="button"
                      aria-label={`Sort by ${columnLabel(header.column)}`}
                      className="inline-flex items-center gap-1"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <table.FlexRender header={header} />

                      <SortIcon sorted={sorted} />
                    </button>
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>

        <tbody className="block sm:table-row-group">
          {bodyRows.map((row) => {
            const href = getRowHref?.(row.original);

            return (
              <tr
                key={row.id}
                className="mb-2 block border p-2 sm:mb-0 sm:table-row sm:border-0 sm:border-b sm:p-0"
              >
                {row.getAllCells().map((cell, index) => {
                  return (
                    <td
                      key={cell.id}
                      data-label={columnLabel(cell.column)}
                      className={cn(
                        "flex justify-between gap-2 py-0.5 sm:table-cell sm:px-2 sm:py-1.5",
                        "before:text-muted-foreground before:content-[attr(data-label)] sm:before:hidden",
                      )}
                    >
                      {index === 0 && href !== undefined ? (
                        <HrefLink href={href}>
                          <table.FlexRender cell={cell} />
                        </HrefLink>
                      ) : (
                        <table.FlexRender cell={cell} />
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>

      {bodyRows.length === 0 ? <p className="text-muted-foreground text-xs">{emptyText}</p> : null}
    </div>
  );
}
