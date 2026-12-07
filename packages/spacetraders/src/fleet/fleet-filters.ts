import type { Ship } from "@projects/spacetraders-api/query";

import { href } from "../nav/paths";
import type { Filter } from "../ui/data-table";
import { STATUS_LABELS } from "./ship-labels";

export function shipHref(ship: Ship): string {
  return href({ to: "ship", shipSymbol: ship.symbol });
}

function optionsOf(values: ReadonlyArray<string>): Array<{ value: string; label: string }> {
  return [...new Set(values)].toSorted().map((value) => ({ value, label: value }));
}

// Role and system options come from the fleet itself; status is the API's fixed set.
export function fleetFilters(ships: ReadonlyArray<Ship>): Array<Filter<Ship>> {
  return [
    {
      id: "role",
      label: "Role",
      options: optionsOf(ships.map((ship) => ship.registration.role)),
      match: (ship, value) => ship.registration.role === value,
    },
    {
      id: "status",
      label: "Status",
      options: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
      match: (ship, value) => ship.nav.status === value,
    },
    {
      id: "system",
      label: "System",
      options: optionsOf(ships.map((ship) => ship.nav.systemSymbol)),
      match: (ship, value) => ship.nav.systemSymbol === value,
    },
  ];
}
