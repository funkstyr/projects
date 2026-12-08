import type { Ship } from "@projects/spacetraders-api/query";

import { href } from "../nav/paths";
import type { Facet } from "../ui/data-table";
import { CAPABILITY_LABELS, shipCapabilities } from "./ship-capabilities";
import { STATUS_LABELS } from "./ship-labels";

export function shipHref(ship: Ship): string {
  return href({ to: "ship", shipSymbol: ship.symbol });
}

function statusLabel(status: string): string {
  return Object.entries(STATUS_LABELS).find(([value]) => value === status)?.[1] ?? status;
}

function capabilityLabel(capability: string): string {
  return (
    Object.entries(CAPABILITY_LABELS).find(([value]) => value === capability)?.[1] ?? capability
  );
}

// Role, status, system and capability (mining actions) chips, with counts from the fleet.
export const FLEET_FACETS: ReadonlyArray<Facet<Ship>> = [
  { id: "role", label: "Role", values: (ship) => [ship.registration.role] },
  {
    id: "status",
    label: "Status",
    values: (ship) => [ship.nav.status],
    valueLabel: statusLabel,
  },
  { id: "system", label: "System", values: (ship) => [ship.nav.systemSymbol] },
  {
    id: "capability",
    label: "Capability",
    values: (ship) => shipCapabilities(ship),
    valueLabel: capabilityLabel,
  },
];

// What the fleet's search box matches.
export function fleetSearch(ship: Ship): ReadonlyArray<string> {
  return [
    ship.symbol,
    ship.registration.name,
    ship.registration.role,
    STATUS_LABELS[ship.nav.status],
    ship.nav.waypointSymbol,
  ];
}
