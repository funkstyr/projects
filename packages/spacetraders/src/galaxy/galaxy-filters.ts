import { href } from "../nav/paths";
import type { Facet } from "../ui/data-table";
import type { GalaxyRow } from "./galaxy-rows";
import type { KnownReason } from "./known-systems";

export const REASON_LABELS = {
  hq: "HQ",
  ship: "Ship",
  gate: "Via gate",
  opened: "Opened",
  lookup: "Looked up",
} as const satisfies Record<KnownReason, string>;

const SHIP_LABELS = { yes: "Has ships", no: "No ships" } as const;

export function systemHref(row: GalaxyRow): string {
  return href({ to: "system", systemSymbol: row.symbol });
}

// Type (once the system's details load) and My ships chips.
export const GALAXY_FACETS: ReadonlyArray<Facet<GalaxyRow>> = [
  {
    id: "type",
    label: "Type",
    values: (row) => (row.system === undefined ? [] : [row.system.type]),
  },
  {
    id: "ships",
    label: "My ships",
    values: (row) => [row.hasShips ? "yes" : "no"],
    valueLabel: (value) => (value === "yes" ? SHIP_LABELS.yes : SHIP_LABELS.no),
  },
];

// What the Galaxy's search box matches.
export function galaxySearch(row: GalaxyRow): ReadonlyArray<string> {
  return [row.symbol, row.system?.type ?? "", row.system?.sectorSymbol ?? ""];
}
