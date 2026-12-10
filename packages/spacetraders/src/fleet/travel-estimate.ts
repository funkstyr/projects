import type { ShipFuel, ShipNavFlightMode } from "@projects/spacetraders-api/query";

type FlightModeFormula = { multiplier: number; fuel: (distance: number) => number };

// Navigate's travel formulas, per flight mode: fuel from the rounded distance (at least 1), and
// time = round(distance × multiplier / engine speed + 15) seconds. The game documents navigation
// at https://docs.spacetraders.io/game-concepts/ship-navigation; these are the community's
// constants for it. CRUISE is checked against a recorded flight (fixtures/navigate.json: 44 fuel,
// 46 s); BURN, DRIFT and STEALTH are not verified, so the dialog calls them estimates and the
// ship shows the server's figures once it flies.
const FLIGHT_MODES = {
  CRUISE: { multiplier: 25, fuel: (distance: number) => distance },
  BURN: { multiplier: 12.5, fuel: (distance: number) => 2 * distance },
  DRIFT: { multiplier: 250, fuel: () => 1 },
  STEALTH: { multiplier: 30, fuel: (distance: number) => distance },
} as const satisfies Record<ShipNavFlightMode, FlightModeFormula>;

// Warp (between systems) burns fuel as navigate does, with its own time multipliers: the
// community's constants, unverified (no warp was recorded), so the dialog calls them estimates.
const WARP_MULTIPLIERS = {
  CRUISE: 50,
  BURN: 25,
  DRIFT: 300,
  STEALTH: 50,
} as const satisfies Record<ShipNavFlightMode, number>;

const DEPARTURE_SECONDS = 15;

type Point = { x: number; y: number };

export type TravelEstimate = { fuel: number; seconds: number };

export function travelDistance(from: Point, to: Point): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

// The fuel a navigate or a warp burns over `distance` in `mode`.
export function travelFuel(distance: number, mode: ShipNavFlightMode): number {
  return FLIGHT_MODES[mode].fuel(Math.max(1, Math.round(distance)));
}

// A navigate's fuel and time over `distance` in `mode` at `engineSpeed`.
export function navigateEstimate(
  distance: number,
  mode: ShipNavFlightMode,
  engineSpeed: number,
): TravelEstimate {
  const { multiplier, fuel } = FLIGHT_MODES[mode];

  const units = Math.max(1, Math.round(distance));

  return finiteEstimate({
    fuel: fuel(units),
    seconds: Math.round((units * multiplier) / engineSpeed + DEPARTURE_SECONDS),
  });
}

// A warp's fuel and time over `distance` (between the two systems' coordinates) in `mode`.
export function warpEstimate(
  distance: number,
  mode: ShipNavFlightMode,
  engineSpeed: number,
): TravelEstimate {
  const units = Math.max(1, Math.round(distance));

  return finiteEstimate({
    fuel: FLIGHT_MODES[mode].fuel(units),
    seconds: Math.round((units * WARP_MULTIPLIERS[mode]) / engineSpeed + DEPARTURE_SECONDS),
  });
}

// An estimate the dialog can show: a zero engine speed or a NaN distance would otherwise
// promise an Infinity- or NaN-second flight.
function finiteEstimate(estimate: TravelEstimate): TravelEstimate {
  if (!Number.isFinite(estimate.fuel) || !Number.isFinite(estimate.seconds)) {
    throw new Error(`navigate estimate isn't finite: ${JSON.stringify(estimate)}`);
  }

  return estimate;
}

// Whether the ship's tank covers `fuel`; a ship with no tank (a probe) flies without fuel.
export function canAfford(tank: Pick<ShipFuel, "current" | "capacity">, fuel: number): boolean {
  return tank.capacity === 0 || tank.current >= fuel;
}
