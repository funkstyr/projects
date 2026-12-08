import { useMemo } from "react";
import type { ReactElement } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { useQueries, useQuery } from "@tanstack/react-query";

import { getSystemOptions } from "@projects/spacetraders-api/query";
import type { System } from "@projects/spacetraders-api/query";

import { allShipsQuery } from "../fleet/all-ships-query";
import { useHqSystem } from "../nav/use-hq-system";
import { useSession } from "../session/use-session";
import { DataTable } from "../ui/data-table";
import { publicQuery, STATIC_STALE_MS } from "../ui/public-query";
import { columnHelper } from "../ui/table-features";
import { GALAXY_FACETS, galaxySearch, REASON_LABELS, systemHref } from "./galaxy-filters";
import { GalaxyMap } from "./galaxy-map";
import { galaxyRows } from "./galaxy-rows";
import type { GalaxyRow } from "./galaxy-rows";
import { defaultKnownSystems, systemsUnder } from "./known-systems";
import { shipSystems } from "./ship-systems";
import { SystemLookup } from "./system-lookup";
import { useKnowSystems } from "./use-know-systems";

const helper = columnHelper<GalaxyRow>();

const COLUMNS = [
  helper.accessor("symbol", { header: "Symbol" }),
  helper.accessor((row) => row.system?.type ?? "", { id: "type", header: "Type" }),
  helper.accessor((row) => row.system?.sectorSymbol ?? "", { id: "sector", header: "Sector" }),
  helper.accessor((row) => (row.system === undefined ? "" : `${row.system.x}, ${row.system.y}`), {
    id: "coordinates",
    header: "Coordinates",
    enableSorting: false,
  }),
  helper.accessor((row) => row.system?.waypoints.length ?? 0, {
    id: "waypoints",
    header: "Waypoints",
    cell: ({ row }) => row.original.system?.waypoints.length ?? "",
  }),
  helper.accessor((row) => row.distance ?? Number.POSITIVE_INFINITY, {
    id: "distance",
    header: "Distance from HQ",
    cell: ({ row }) => row.original.distance ?? "",
  }),
  helper.accessor((row) => (row.hasShips ? "Yes" : ""), {
    id: "hasShips",
    header: "My ships",
    enableSorting: false,
  }),
  helper.accessor((row) => row.reasons.map((reason) => REASON_LABELS[reason]).join(", "), {
    id: "reasons",
    header: "Known as",
    enableSorting: false,
  }),
];

// A system's details: public, cached for the hour, never paged through the whole galaxy.
function systemQuery(systemSymbol: string) {
  return {
    ...publicQuery(getSystemOptions({ path: { systemSymbol } })),
    staleTime: STATIC_STALE_MS,
  };
}

type SystemResult = { data?: { data: System } | undefined };

// The loaded systems by symbol; module-level, so useQueries keeps the result while none change.
function loadedSystems(results: ReadonlyArray<SystemResult>): ReadonlyMap<string, System> {
  return new Map(
    results.flatMap((result): Array<[string, System]> =>
      result.data === undefined ? [] : [[result.data.data.symbol, result.data.data]],
    ),
  );
}

// The systems you know of (your HQ, your ships', the ones you opened or looked up), with each
// one's type, sector, coordinates, waypoints and distance from HQ; the same systems on a map.
export function GalaxyScreen(): ReactElement {
  const resetDate = useSession().agent?.resetDate;

  const store = defaultKnownSystems();

  const { data: saved } = useLiveQuery(() => store.systems, [store]);

  const ships = useQuery(allShipsQuery()).data;

  const withShips = useMemo(() => shipSystems(ships), [ships]);

  useKnowSystems(withShips, "ship");

  const hqSymbol = useHqSystem();

  const known = useMemo(
    () => (resetDate === undefined ? [] : systemsUnder(saved ?? [], resetDate)),
    [saved, resetDate],
  );

  const loaded = useQueries({
    queries: known.map((row) => systemQuery(row.id)),
    combine: loadedSystems,
  });

  const rows = useMemo(
    () => galaxyRows(known, loaded, hqSymbol, new Set(withShips)),
    [known, loaded, hqSymbol, withShips],
  );

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Galaxy</h1>

      {resetDate === undefined ? null : <SystemLookup resetDate={resetDate} />}

      <GalaxyMap rows={rows} hqSymbol={hqSymbol} />

      <DataTable
        data={rows}
        columns={COLUMNS}
        emptyText="No known systems"
        getRowHref={systemHref}
        name="systems"
        urlKey="galaxy"
        search={galaxySearch}
        facets={GALAXY_FACETS}
      />
    </section>
  );
}
