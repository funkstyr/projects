import type { System } from "@projects/spacetraders-api/query";

import type { KnownReason, KnownSystem } from "./known-systems";

// One row of the Galaxy table: a known system, its details once loaded, its distance from HQ
// (once both are loaded, rounded to a whole unit) and whether one of your ships is there.
export type GalaxyRow = {
  symbol: string;
  reasons: ReadonlyArray<KnownReason>;
  system: System | undefined;
  distance: number | undefined;
  hasShips: boolean;
};

export function galaxyRows(
  known: ReadonlyArray<KnownSystem>,
  details: ReadonlyMap<string, System>,
  hqSymbol: string | undefined,
  shipSystems: ReadonlySet<string>,
): Array<GalaxyRow> {
  const hq = hqSymbol === undefined ? undefined : details.get(hqSymbol);

  return known.map((row) => {
    const system = details.get(row.id);

    const distance =
      system === undefined || hq === undefined
        ? undefined
        : Math.round(Math.hypot(system.x - hq.x, system.y - hq.y));

    return {
      symbol: row.id,
      reasons: row.reasons,
      system,
      distance,
      hasShips: shipSystems.has(row.id),
    };
  });
}
