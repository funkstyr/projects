import { useCallback } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import type { Ship } from "@projects/spacetraders-api/query";

import { shipSystems } from "../galaxy/ship-systems";
import { useKnowSystems } from "../galaxy/use-know-systems";
import { DataTable } from "../ui/data-table";
import { columnHelper } from "../ui/table-features";
import { allShipsQuery } from "./all-ships-query";
import { FLEET_FACETS, fleetSearch, shipHref } from "./fleet-filters";
import { STATUS_LABELS, amountOf } from "./ship-labels";
import { WaypointLink } from "./waypoint-link";

const helper = columnHelper<Ship>();

const FLEET_COLUMNS = [
  helper.accessor("symbol", { header: "Symbol" }),
  helper.accessor((ship) => ship.registration.role, { id: "role", header: "Role" }),
  helper.accessor((ship) => STATUS_LABELS[ship.nav.status], { id: "status", header: "Status" }),
  helper.accessor((ship) => ship.nav.waypointSymbol, {
    id: "waypoint",
    header: "Waypoint",
    cell: ({ row }) => (
      <WaypointLink
        systemSymbol={row.original.nav.systemSymbol}
        waypointSymbol={row.original.nav.waypointSymbol}
      />
    ),
  }),
  helper.accessor((ship) => amountOf(ship.fuel.current, ship.fuel.capacity), {
    id: "fuel",
    header: "Fuel",
  }),
  helper.accessor((ship) => amountOf(ship.cargo.units, ship.cargo.capacity), {
    id: "cargo",
    header: "Cargo",
  }),
];

export function FleetScreen(): ReactElement {
  const shipsQuery = useQuery(allShipsQuery());

  const ships = shipsQuery.data;

  useKnowSystems(shipSystems(ships), "ship");

  const { refetch } = shipsQuery;

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  if (ships === undefined) {
    if (shipsQuery.isError) {
      return (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p>Could not load your fleet.</p>

          <Button type="button" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      );
    }

    return <p className="text-muted-foreground text-sm">Loading fleet...</p>;
  }

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Fleet</h1>

      <DataTable
        data={ships}
        columns={FLEET_COLUMNS}
        emptyText="No ships"
        getRowHref={shipHref}
        name="ships"
        urlKey="fleet"
        search={fleetSearch}
        facets={FLEET_FACETS}
      />
    </section>
  );
}
