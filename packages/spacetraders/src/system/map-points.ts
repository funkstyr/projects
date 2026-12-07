import type { Ship, Waypoint, WaypointType } from "@projects/spacetraders-api/query";

// The map's categories, in fixed colour order: a type keeps its colour whatever the system holds.
// Fourteen API types fold into eight, the last being "Other" (no ninth generated hue).
export const MAP_GROUPS = [
  "Planet",
  "Gas giant",
  "Moon",
  "Orbital station",
  "Jump gate",
  "Asteroid",
  "Fuel station",
  "Other",
] as const;

export type MapGroup = (typeof MAP_GROUPS)[number];

const GROUP_OF: Record<WaypointType, MapGroup> = {
  PLANET: "Planet",
  GAS_GIANT: "Gas giant",
  MOON: "Moon",
  ORBITAL_STATION: "Orbital station",
  JUMP_GATE: "Jump gate",
  ASTEROID_FIELD: "Asteroid",
  ASTEROID: "Asteroid",
  ENGINEERED_ASTEROID: "Asteroid",
  ASTEROID_BASE: "Asteroid",
  FUEL_STATION: "Fuel station",
  NEBULA: "Other",
  DEBRIS_FIELD: "Other",
  GRAVITY_WELL: "Other",
  ARTIFICIAL_GRAVITY_WELL: "Other",
};

// One plotted mark; `waypointSymbol` is where a click on it goes.
export type MapPoint = { waypointSymbol: string; x: number; y: number; label: string };

export type MapSeries = { group: MapGroup; points: Array<MapPoint> };

// Waypoints by map group, in MAP_GROUPS order, empty groups left out.
export function waypointSeries(waypoints: ReadonlyArray<Waypoint>): Array<MapSeries> {
  return MAP_GROUPS.flatMap((group) => {
    const points = waypoints.flatMap((waypoint) =>
      GROUP_OF[waypoint.type] === group
        ? [
            {
              waypointSymbol: waypoint.symbol,
              x: waypoint.x,
              y: waypoint.y,
              label: `${waypoint.symbol} (${waypoint.type})`,
            },
          ]
        : [],
    );

    return points.length === 0 ? [] : [{ group, points }];
  });
}

// Ships parked at a waypoint (docked or in orbit there); in-transit ships are between waypoints.
export function shipsAt(ships: ReadonlyArray<Ship>, waypointSymbol: string): Array<Ship> {
  return ships.filter(
    (ship) => ship.nav.status !== "IN_TRANSIT" && ship.nav.waypointSymbol === waypointSymbol,
  );
}

// One mark per waypoint of the system where any of your ships is parked.
export function shipPoints(
  ships: ReadonlyArray<Ship>,
  waypoints: ReadonlyArray<Waypoint>,
): Array<MapPoint> {
  return waypoints.flatMap((waypoint) => {
    const here = shipsAt(ships, waypoint.symbol);

    if (here.length === 0) {
      return [];
    }

    const names = here.map((ship) => ship.symbol).join(", ");

    return [{ waypointSymbol: waypoint.symbol, x: waypoint.x, y: waypoint.y, label: names }];
  });
}
