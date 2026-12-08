import type { Ship } from "@projects/spacetraders-api/query";

import { systemOfWaypoint } from "../nav/system-of-waypoint";

// Why `ship` can't fly to `market` from a route now, or undefined when it can: navigation goes
// from orbit, within the ship's system.
export function sendBlock(ship: Ship, market: string): string | undefined {
  if (ship.nav.status === "IN_TRANSIT") {
    return "In transit";
  }

  if (ship.nav.systemSymbol !== systemOfWaypoint(market)) {
    return "In another system";
  }

  if (ship.nav.waypointSymbol === market) {
    return "Already there";
  }

  return ship.nav.status === "DOCKED" ? "Docked: orbit first" : undefined;
}
