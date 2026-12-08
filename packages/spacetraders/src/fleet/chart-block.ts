import type { Ship, Waypoint } from "@projects/spacetraders-api/query";

// The API marks a waypoint nobody has charted yet with the UNCHARTED trait (its chart is absent).
export function isUncharted(waypoint: Pick<Waypoint, "traits">): boolean {
  return waypoint.traits.some((trait) => trait.symbol === "UNCHARTED");
}

// Why the ship can't Chart where it is, or undefined when it can: docked or in orbit at an
// uncharted waypoint. `failed`: the waypoint couldn't be loaded.
export function chartBlock(
  ship: Ship,
  waypoint: Pick<Waypoint, "traits"> | undefined,
  failed = false,
): string | undefined {
  if (ship.nav.status === "IN_TRANSIT") {
    return "In transit";
  }

  if (waypoint === undefined) {
    return failed ? "Waypoint unavailable" : "Loading the waypoint";
  }

  return isUncharted(waypoint) ? undefined : "Already charted";
}
