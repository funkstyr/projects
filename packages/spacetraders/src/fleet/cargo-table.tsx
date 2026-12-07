import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";

import { jettisonMutation, sellCargoMutation } from "@projects/spacetraders-api/query";
import type { Ship, ShipCargoItem } from "@projects/spacetraders-api/query";

import { DataTable } from "../ui/data-table";
import { columnHelper } from "../ui/table-features";
import { CargoActions } from "./cargo-actions";
import { CargoHandlersContext } from "./cargo-handlers";
import { useShipMutation } from "./use-ship-mutation";

const helper = columnHelper<ShipCargoItem>();

const COLUMNS = [
  helper.accessor("symbol", { header: "Good" }),
  helper.accessor("name", { header: "Name" }),
  helper.accessor("units", { header: "Units" }),
  helper.display({
    id: "actions",
    header: "Actions",
    cell: ({ row }) => <CargoActions item={row.original} />,
  }),
];

// The hold, each stack with Sell (when docked) and Jettison; a failure shows above the table.
export function CargoTable({ ship }: { ship: Ship }): ReactElement {
  const { symbol: shipSymbol } = ship;

  const sell = useShipMutation(shipSymbol, sellCargoMutation());

  const jettison = useShipMutation(shipSymbol, jettisonMutation());

  const { mutate: mutateSell } = sell;

  const onSell = useCallback(
    (item: ShipCargoItem) =>
      mutateSell({ path: { shipSymbol }, body: { symbol: item.symbol, units: item.units } }),
    [mutateSell, shipSymbol],
  );

  const { mutate: mutateJettison } = jettison;

  const onJettison = useCallback(
    (item: ShipCargoItem) =>
      mutateJettison({ path: { shipSymbol }, body: { symbol: item.symbol, units: item.units } }),
    [mutateJettison, shipSymbol],
  );

  const canSell = ship.nav.status === "DOCKED";
  const busy = sell.isPending || jettison.isPending;

  const handlers = useMemo(
    () => ({ canSell, busy, onSell, onJettison }),
    [busy, canSell, onJettison, onSell],
  );

  const errorMessage = sell.errorMessage ?? jettison.errorMessage;

  return (
    <section aria-label="Cargo" className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">Cargo</h2>

      {errorMessage === undefined ? null : (
        <p role="alert" className="text-destructive text-xs">
          {errorMessage}
        </p>
      )}

      <CargoHandlersContext value={handlers}>
        <DataTable data={ship.cargo.inventory} columns={COLUMNS} emptyText="The hold is empty" />
      </CargoHandlersContext>
    </section>
  );
}
