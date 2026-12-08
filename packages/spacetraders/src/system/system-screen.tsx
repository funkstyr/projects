import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import type { Ship, Waypoint } from "@projects/spacetraders-api/query";

import { allShipsQuery } from "../fleet/all-ships-query";
import { fetchWaypointsPage, systemWaypointsKey } from "../fleet/system-waypoints-query";
import { useKnowSystems } from "../galaxy/use-know-systems";
import { href } from "../nav/paths";
import { DataTable } from "../ui/data-table";
import { STATIC_STALE_MS } from "../ui/public-query";
import { columnHelper } from "../ui/table-features";
import { useAllPages } from "../ui/use-all-pages";
import { shipsAt } from "./map-points";
import { SystemMap } from "./system-map";
import { waypointFacets, waypointSearch } from "./waypoint-filters";
import type { WaypointRow } from "./waypoint-filters";

const helper = columnHelper<WaypointRow>();

const COLUMNS = [
  helper.accessor((row) => row.waypoint.symbol, { id: "symbol", header: "Symbol" }),
  helper.accessor((row) => row.waypoint.type, { id: "type", header: "Type" }),
  helper.accessor((row) => row.waypoint.traits.map((trait) => trait.name).join(", "), {
    id: "traits",
    header: "Traits",
  }),
  helper.accessor("shipsHere", { header: "Ships here" }),
];

const NO_SHIPS: ReadonlyArray<Ship> = [];

function rowHref(row: WaypointRow): string {
  const { systemSymbol, symbol } = row.waypoint;

  return href({ to: "waypoint", systemSymbol, waypointSymbol: symbol });
}

// Every waypoint of the system, all pages (the map shows them all; the table filters them here).
function useWaypoints(systemSymbol: string) {
  const fetchPage = useCallback(
    (page: number, limit: number, signal: AbortSignal) =>
      fetchWaypointsPage(systemSymbol, page, limit, signal),
    [systemSymbol],
  );

  return useAllPages<Waypoint>(fetchPage, systemWaypointsKey(systemSymbol), STATIC_STALE_MS);
}

export function SystemScreen({ systemSymbol }: { systemSymbol: string }): ReactElement {
  const all = useWaypoints(systemSymbol);

  const ships = useQuery(allShipsQuery()).data ?? NO_SHIPS;

  const waypoints = all.data;

  // Opened: known once its waypoints answer (a mistyped symbol never is).
  useKnowSystems(waypoints === undefined ? [] : [systemSymbol], "opened");

  const facets = useMemo(() => waypointFacets(waypoints ?? []), [waypoints]);

  const rows = useMemo(
    () =>
      (waypoints ?? []).map((waypoint) => ({
        waypoint,
        shipsHere: shipsAt(ships, waypoint.symbol).length,
      })),
    [waypoints, ships],
  );

  const { refetch } = all;

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  if (waypoints === undefined) {
    if (all.isError) {
      return (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p>Could not load the waypoints of {systemSymbol}.</p>

          <Button type="button" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      );
    }

    return <p className="text-muted-foreground text-sm">Loading {systemSymbol}...</p>;
  }

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">{systemSymbol}</h1>

      <SystemMap systemSymbol={systemSymbol} waypoints={waypoints} ships={ships} />

      <DataTable
        data={rows}
        columns={COLUMNS}
        emptyText="No waypoints match"
        getRowHref={rowHref}
        name="waypoints"
        urlKey="wp"
        search={waypointSearch}
        facets={facets}
      />
    </section>
  );
}
