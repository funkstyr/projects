import { use } from "react";
import type { ReactElement, ReactNode } from "react";
import type { Column, ReactTable, Row } from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";

import { cn } from "@projects/core-ui/utils";

import { LinkContext } from "../nav/link-contexts";
import type { StFeatures } from "./table-features";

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
export function columnLabel<T extends object>(column: Column<StFeatures, T>): string {
  const header = column.columnDef.header;

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- narrowing the library's string-or-render header
  return typeof header === "string" ? header : column.id;
}

function HrefLink({ href, children }: { href: string; children: ReactNode }): ReactElement {
  const renderLink = use(LinkContext);

  return renderLink({ href, className: "underline-offset-2 hover:underline", children });
}

type TableGridProps<T extends object> = {
  table: ReactTable<StFeatures, T>;
  rows: ReadonlyArray<Row<StFeatures, T>>;
  getRowHref: ((row: T) => string) | undefined;
};

// The table: sortable header buttons from sm up (aria-sort on the th); below sm each row is a
// card of label/value lines and the header row is hidden (SortControl sorts there).
export function TableGrid<T extends object>({
  table,
  rows,
  getRowHref,
}: TableGridProps<T>): ReactElement {
  return (
    <table className="block w-full text-left text-xs sm:table">
      <thead className="hidden sm:table-header-group">
        {table.getHeaderGroups().map((group) => (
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
                  {header.column.getCanSort() ? (
                    <button
                      type="button"
                      aria-label={`Sort by ${columnLabel(header.column)}`}
                      className="inline-flex items-center gap-1"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <table.FlexRender header={header} />

                      <SortIcon sorted={sorted} />
                    </button>
                  ) : (
                    <table.FlexRender header={header} />
                  )}
                </th>
              );
            })}
          </tr>
        ))}
      </thead>

      <tbody className="block sm:table-row-group">
        {rows.map((row) => {
          const href = getRowHref?.(row.original);

          return (
            <tr
              key={row.id}
              className="mb-2 block border p-2 sm:mb-0 sm:table-row sm:border-0 sm:border-b sm:p-0"
            >
              {row.getVisibleCells().map((cell, index) => (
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
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
