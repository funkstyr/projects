import type { Ship, ShipModule, System } from "@projects/spacetraders-api/query";

import { formatDuration } from "../time/format-duration";
import type { DestinationItem } from "./destination-items";
import { canAfford, travelDistance, warpEstimate } from "./travel-estimate";

const WARP_DRIVES: ReadonlySet<ShipModule["symbol"]> = new Set([
  "MODULE_WARP_DRIVE_I",
  "MODULE_WARP_DRIVE_II",
  "MODULE_WARP_DRIVE_III",
]);

// Whether the ship can warp to another system: only with a warp drive fitted.
export function canWarp(ship: Ship): boolean {
  return ship.modules.some((module) => WARP_DRIVES.has(module.symbol));
}

// The warp picker's choices: every loaded known system but the ship's own, with its estimated
// fuel and time in the ship's flight mode; one the tank can't cover is disabled. None until the
// ship's own system (where the distance starts) has loaded.
export function warpItems(
  systems: ReadonlyArray<System>,
  currentSystem: string,
  ship: Ship,
): Array<DestinationItem> {
  const origin = systems.find((system) => system.symbol === currentSystem);

  if (origin === undefined) {
    return [];
  }

  return systems.flatMap((system): Array<DestinationItem> => {
    if (system.symbol === currentSystem) {
      return [];
    }

    const { fuel, seconds } = warpEstimate(
      travelDistance(origin, system),
      ship.nav.flightMode,
      ship.engine.speed,
    );

    return canAfford(ship.fuel, fuel)
      ? [
          {
            value: system.symbol,
            label: `${system.symbol} · ~${fuel} fuel · ~${formatDuration(seconds)} (est.)`,
            disabled: false,
          },
        ]
      : [
          {
            value: system.symbol,
            label: `${system.symbol} · Not enough fuel (~${fuel})`,
            disabled: true,
          },
        ];
  });
}
