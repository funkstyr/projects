import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  getMarketOptions,
  jettisonMutation,
  sellCargoMutation,
} from "@projects/spacetraders-api/query";
import type { Ship, ShipCargoItem } from "@projects/spacetraders-api/query";

import { DataTable } from "../ui/data-table";
import { publicQuery } from "../ui/public-query";
import { columnHelper } from "../ui/table-features";
import { CargoActions } from "./cargo-actions";
import { CargoHandlersContext } from "./cargo-handlers";
import { cargoSale } from "./cargo-sale";
import type { DockedMarket } from "./cargo-sale";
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

// The hold, each stack with Sell (when docked, clamped to the market's trade volume) and Jettison;
// a failure shows above the table.
export function CargoTable({ ship }: { ship: Ship }): ReactElement {
  const { symbol: shipSymbol } = ship;

  const docked = ship.nav.status === "DOCKED";

  // Same key as the waypoint's Market panel, so either screen fills the other's cache.
  const marketQuery = useQuery({
    ...publicQuery(
      getMarketOptions({
        path: { systemSymbol: ship.nav.systemSymbol, waypointSymbol: ship.nav.waypointSymbol },
      }),
    ),
    enabled: docked,
  });

  const market = useMemo((): DockedMarket => {
    if (marketQuery.data !== undefined) {
      return { status: "ready", market: marketQuery.data.data };
    }

    return marketQuery.isError ? { status: "missing" } : { status: "loading" };
  }, [marketQuery.data, marketQuery.isError]);

  const saleOf = useCallback(
    (item: ShipCargoItem) => cargoSale(ship, item, market),
    [market, ship],
  );

  const sell = useShipMutation(shipSymbol, sellCargoMutation());

  const jettison = useShipMutation(shipSymbol, jettisonMutation());

  const { mutate: mutateSell } = sell;

  const onSell = useCallback(
    (item: ShipCargoItem, units: number) =>
      mutateSell({ path: { shipSymbol }, body: { symbol: item.symbol, units } }),
    [mutateSell, shipSymbol],
  );

  const { mutate: mutateJettison } = jettison;

  const onJettison = useCallback(
    (item: ShipCargoItem) =>
      mutateJettison({ path: { shipSymbol }, body: { symbol: item.symbol, units: item.units } }),
    [mutateJettison, shipSymbol],
  );

  const busy = sell.isPending || jettison.isPending;

  const handlers = useMemo(
    () => ({ busy, saleOf, onSell, onJettison }),
    [busy, onJettison, onSell, saleOf],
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
