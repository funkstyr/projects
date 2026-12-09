import type { Ship } from "@projects/spacetraders-api/query";

// Whether the ship is at (or flying to) a jump gate: only then does the navigate dialog offer Jump.
export function atJumpGate(ship: Ship): boolean {
  const { waypointSymbol, route } = ship.nav;

  return route.destination.symbol === waypointSymbol && route.destination.type === "JUMP_GATE";
}

// Why a ship at a gate can't jump now, or undefined when it can: the API jumps only from orbit,
// and a jump starts a cooldown the next one waits out.
export function jumpBlock(ship: Ship, coolingDown: boolean): string | undefined {
  if (ship.nav.status === "IN_TRANSIT") {
    return "In transit";
  }

  if (ship.nav.status === "DOCKED") {
    return "Orbit first";
  }

  return coolingDown ? "Cooling down" : undefined;
}
