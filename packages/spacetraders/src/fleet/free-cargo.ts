import type { Ship } from "@projects/spacetraders-api/query";

// Units the ship's hold can still take.
export function freeCargo(ship: Ship): number {
  return ship.cargo.capacity - ship.cargo.units;
}
