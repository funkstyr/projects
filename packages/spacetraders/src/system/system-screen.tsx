import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import type { Ship, Waypoint } from "@projects/spacetraders-api/query";

import { allShipsQuery } from "../fleet/all-ships-query";
import { fetchWaypointsPage, systemWaypointsKey } from "../fleet/system-waypoints-query";
import type { WaypointFilter } from "../fleet/system-waypoints-query";
import { href } from "../nav/paths";
import { DataTable } from "../ui/data-table";
import { FilterBar } from "../ui/filter-bar";
import { STATIC_STALE_MS } from "../ui/public-query";
import { columnHelper } from "../ui/table-features";
import { useAllPages } from "../ui/use-all-pages";
import { shipsAt } from "./map-points";
import { SystemMap } from "./system-map";
import { apiFilter, waypointFilters } from "./waypoint-filters";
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

// Every waypoint of the system, all pages, filtered on the server.
function useWaypoints(systemSymbol: string, filter: WaypointFilter) {
  const fetchPage = useCallback(
    (page: number, limit: number, signal: AbortSignal) =>
      fetchWaypointsPage(systemSymbol, filter, page, limit, signal),
    [systemSymbol, filter],
  );

  return useAllPages<Waypoint>(
    fetchPage,
    systemWaypointsKey(systemSymbol, filter),
    STATIC_STALE_MS,
  );
}

const NO_FILTER: WaypointFilter = {};

export function SystemScreen({ systemSymbol }: { systemSymbol: string }): ReactElement {
  const all = useWaypoints(systemSymbol, NO_FILTER);

  const ships = useQuery(allShipsQuery()).data ?? NO_SHIPS;

  const [values, setValues] = useState<Record<string, string>>({});

  const setFilter = useCallback(
    (id: string, value: string) => setValues((prev) => ({ ...prev, [id]: value })),
    [],
  );

  const waypoints = all.data;

  const filters = useMemo(() => waypointFilters(waypoints ?? []), [waypoints]);

  const filter = useMemo(() => apiFilter(waypoints ?? [], values), [waypoints, values]);

  const filtered = useWaypoints(systemSymbol, filter);

  const rows = useMemo(
    () =>
      (filtered.data ?? []).map((waypoint) => ({
        waypoint,
        shipsHere: shipsAt(ships, waypoint.symbol).length,
      })),
    [filtered.data, ships],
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

      <FilterBar filters={filters} values={values} onChange={setFilter} />

      {filtered.isError ? (
        <p role="alert" className="text-destructive text-xs">
          Could not load the filtered waypoints.
        </p>
      ) : null}

      {filtered.data === undefined && !filtered.isError ? (
        <p className="text-muted-foreground text-xs">Loading waypoints...</p>
      ) : (
        <DataTable
          data={rows}
          columns={COLUMNS}
          emptyText="No waypoints match"
          getRowHref={rowHref}
        />
      )}
    </section>
  );
}
