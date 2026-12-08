import type { Ship } from "@projects/spacetraders-api/query";

// The systems your ships are in, each once, by symbol.
export function shipSystems(ships: ReadonlyArray<Ship> | undefined): Array<string> {
  return [...new Set((ships ?? []).map((ship) => ship.nav.systemSymbol))].toSorted();
}
