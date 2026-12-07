import type { ReactElement } from "react";

import type { ShipCargoItem } from "@projects/spacetraders-api/query";

import { DataTable, columnHelper } from "../ui/data-table";

const helper = columnHelper<ShipCargoItem>();

const COLUMNS = [
  helper.accessor("symbol", { header: "Good" }),
  helper.accessor("name", { header: "Name" }),
  helper.accessor("units", { header: "Units" }),
];

export function CargoTable({ inventory }: { inventory: Array<ShipCargoItem> }): ReactElement {
  return (
    <section aria-label="Cargo" className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">Cargo</h2>

      <DataTable data={inventory} columns={COLUMNS} emptyText="The hold is empty" />
    </section>
  );
}
