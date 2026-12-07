import type { Waypoint } from "@projects/spacetraders-api/query";

import type { WaypointFilter } from "../fleet/system-waypoints-query";
import { ALL } from "../ui/filter-bar";
import type { Filter } from "../ui/filter-bar";

export type WaypointRow = { waypoint: Waypoint; shipsHere: number };

function optionsOf(values: ReadonlyArray<string>): Array<{ value: string; label: string }> {
  return [...new Set(values)].toSorted().map((value) => ({ value, label: value }));
}

// Type and trait filters; their options are what the (unfiltered) system holds.
export function waypointFilters(waypoints: ReadonlyArray<Waypoint>): Array<Filter<WaypointRow>> {
  return [
    {
      id: "type",
      label: "Type",
      options: optionsOf(waypoints.map((waypoint) => waypoint.type)),
      match: (row, value) => row.waypoint.type === value,
    },
    {
      id: "trait",
      label: "Trait",
      options: optionsOf(waypoints.flatMap((waypoint) => waypoint.traits.map((t) => t.symbol))),
      match: (row, value) => row.waypoint.traits.some((trait) => trait.symbol === value),
    },
  ];
}

// The chosen filter values as API query parameters (the values come from the waypoints' own
// types and traits, so they are looked up there rather than cast).
export function apiFilter(
  waypoints: ReadonlyArray<Waypoint>,
  values: Readonly<Record<string, string>>,
): WaypointFilter {
  const filter: WaypointFilter = {};

  const typeValue = values["type"] ?? ALL;
  const type = waypoints.find((waypoint) => waypoint.type === typeValue)?.type;

  if (type !== undefined) {
    filter.type = type;
  }

  const traitValue = values["trait"] ?? ALL;

  const trait = waypoints
    .flatMap((waypoint) => waypoint.traits)
    .find((candidate) => candidate.symbol === traitValue)?.symbol;

  if (trait !== undefined) {
    filter.traits = trait;
  }

  return filter;
}
