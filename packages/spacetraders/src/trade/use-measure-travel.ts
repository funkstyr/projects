import { useMemo } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { useQueries } from "@tanstack/react-query";

import type { ShipNavFlightMode, Waypoint } from "@projects/spacetraders-api/query";

import { systemWaypointsQuery } from "../fleet/system-waypoints-query";
import { defaultKnownSystems, systemsUnder } from "../galaxy/known-systems";
import { useSystems } from "../galaxy/use-systems";
import type { PriceRow } from "../market/price-book";
import { measureTravel } from "./route-travel";
import type { MeasureTravel } from "./trade-routes";

type Point = { x: number; y: number };

const NONE: ReadonlyArray<string> = [];

type WaypointsResult = { data?: ReadonlyArray<Waypoint> | undefined };

// The loaded waypoints' coordinates by symbol; module-level, so useQueries keeps the result.
function waypointPoints(results: ReadonlyArray<WaypointsResult>): ReadonlyMap<string, Point> {
  return new Map(
    results.flatMap((result) =>
      (result.data ?? []).map((waypoint): [string, Point] => [waypoint.symbol, waypoint]),
    ),
  );
}

// Measures each route's travel from the systems known under `resetDate` and the coordinates of
// the systems that hold `prices` (each system, and its waypoints), in the ship's `mode`.
export function useMeasureTravel(
  prices: ReadonlyArray<PriceRow>,
  resetDate: string | undefined,
  mode: ShipNavFlightMode,
): MeasureTravel {
  const store = defaultKnownSystems();

  const { data: saved } = useLiveQuery(() => store.systems, [store]);

  const known = useMemo(
    () =>
      new Set(
        resetDate === undefined ? [] : systemsUnder(saved ?? [], resetDate).map((row) => row.id),
      ),
    [saved, resetDate],
  );

  // Only systems with prices are ever measured, and only known ones across systems.
  const priced = useMemo(
    () => [...new Set(prices.map((row) => row.systemSymbol))].toSorted(),
    [prices],
  );

  // Systems' coordinates only measure a route between two of them: one system needs none.
  const knownPriced = priced.filter((symbol) => known.has(symbol));

  const { systems } = useSystems(knownPriced.length > 1 ? knownPriced : NONE);

  const waypoints = useQueries({
    queries: priced.map((symbol) => systemWaypointsQuery(symbol, true)),
    combine: waypointPoints,
  });

  return useMemo(
    () => measureTravel({ known, systems, waypoints, mode }),
    [known, systems, waypoints, mode],
  );
}
