import type { ShipNavStatus } from "@projects/spacetraders-api/query";

export const STATUS_LABELS: Readonly<Record<ShipNavStatus, string>> = {
  DOCKED: "Docked",
  IN_ORBIT: "In orbit",
  IN_TRANSIT: "In transit",
};

// "current/capacity", as fuel and cargo read in the fleet table and on the ship.
export function amountOf(current: number, capacity: number): string {
  return `${current}/${capacity}`;
}
