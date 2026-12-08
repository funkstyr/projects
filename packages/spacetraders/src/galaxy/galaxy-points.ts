import { SERIES_COLORS } from "../ui/series-colors";
import type { GalaxyRow } from "./galaxy-rows";

// Systems in the first series colour, the HQ in the second; your ships as rings, as on the
// system map.
export const GALAXY_COLORS = {
  system: SERIES_COLORS[0] ?? "",
  hq: SERIES_COLORS[1] ?? "",
  ships: "var(--foreground)",
} as const;

// One plotted system; `systemSymbol` is where a click on it goes.
export type GalaxyPoint = { systemSymbol: string; x: number; y: number; label: string };

export type GalaxyPoints = {
  systems: Array<GalaxyPoint>;
  // The HQ's system, when it's known and loaded (zero or one point).
  hq: Array<GalaxyPoint>;
  ships: Array<GalaxyPoint>;
};

// The Galaxy table's systems whose details have loaded, at their coordinates, with the HQ and
// the systems your ships are in as their own marks: nothing the table doesn't list.
export function galaxyPoints(
  rows: ReadonlyArray<GalaxyRow>,
  hqSymbol: string | undefined,
): GalaxyPoints {
  const systems = rows.flatMap((row) =>
    row.system === undefined
      ? []
      : [
          {
            systemSymbol: row.symbol,
            x: row.system.x,
            y: row.system.y,
            label: `${row.symbol} (${row.system.type})`,
          },
        ],
  );

  const marked = (keep: (point: GalaxyPoint) => boolean, note: string): Array<GalaxyPoint> =>
    systems.flatMap((point) =>
      keep(point) ? [{ ...point, label: `${point.label}, ${note}` }] : [],
    );

  const withShips = new Set(rows.flatMap((row) => (row.hasShips ? [row.symbol] : [])));

  return {
    systems,
    hq: marked((point) => point.systemSymbol === hqSymbol, "your HQ"),
    ships: marked((point) => withShips.has(point.systemSymbol), "your ships"),
  };
}
