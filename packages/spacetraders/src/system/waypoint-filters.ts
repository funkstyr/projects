import type { Waypoint } from "@projects/spacetraders-api/query";

import type { Facet } from "../ui/data-table";

export type WaypointRow = { waypoint: Waypoint; shipsHere: number };

// A trait's name from its symbol (chips show "Marketplace", the URL keeps MARKETPLACE).
function traitNames(waypoints: ReadonlyArray<Waypoint>): ReadonlyMap<string, string> {
  return new Map(
    waypoints.flatMap((waypoint) => waypoint.traits.map((trait) => [trait.symbol, trait.name])),
  );
}

// Type and trait chips over the whole system (every page is fetched for the map), counted on the
// client: one request per system, not one per filter.
export function waypointFacets(waypoints: ReadonlyArray<Waypoint>): Array<Facet<WaypointRow>> {
  const names = traitNames(waypoints);

  return [
    { id: "type", label: "Type", values: (row) => [row.waypoint.type] },
    {
      id: "trait",
      label: "Trait",
      values: (row) => row.waypoint.traits.map((trait) => trait.symbol),
      valueLabel: (symbol) => names.get(symbol) ?? symbol,
    },
  ];
}

// What the waypoints' search box matches.
export function waypointSearch(row: WaypointRow): ReadonlyArray<string> {
  const { waypoint } = row;

  return [
    waypoint.symbol,
    waypoint.type,
    ...waypoint.traits.flatMap((trait) => [trait.symbol, trait.name]),
    waypoint.faction?.symbol ?? "",
  ];
}
