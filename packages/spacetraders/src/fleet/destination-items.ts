import type { Ship, Waypoint } from "@projects/spacetraders-api/query";

import { formatDuration } from "../time/format-duration";
import { canAfford, navigateEstimate, travelDistance } from "./travel-estimate";

type Point = { x: number; y: number };

export type DestinationItem = { value: string; label: string; disabled: boolean };

// One choice: the waypoint, its estimated fuel and time from `origin`, or Not enough fuel.
function destinationItem(waypoint: Waypoint, origin: Point, ship: Ship): DestinationItem {
  const name = `${waypoint.symbol} (${waypoint.type})`;

  const { fuel, seconds } = navigateEstimate(
    travelDistance(origin, waypoint),
    ship.nav.flightMode,
    ship.engine.speed,
  );

  if (!canAfford(ship.fuel, fuel)) {
    return {
      value: waypoint.symbol,
      label: `${name} · Not enough fuel (~${fuel})`,
      disabled: true,
    };
  }

  const cost = ship.fuel.capacity === 0 ? "no fuel" : `~${fuel} fuel`;

  return {
    value: waypoint.symbol,
    label: `${name} · ${cost} · ~${formatDuration(seconds)} (est.)`,
    disabled: false,
  };
}

// The navigate picker's choices: every other waypoint of the system with its estimated fuel and
// time from where the ship is, in its flight mode; one the tank can't cover is disabled.
export function destinationItems(
  waypoints: ReadonlyArray<Waypoint>,
  ship: Ship,
): Array<DestinationItem> {
  const { waypointSymbol, route } = ship.nav;

  const origin =
    waypoints.find((waypoint) => waypoint.symbol === waypointSymbol) ?? route.destination;

  return waypoints.flatMap((waypoint) =>
    waypoint.symbol === waypointSymbol ? [] : [destinationItem(waypoint, origin, ship)],
  );
}
