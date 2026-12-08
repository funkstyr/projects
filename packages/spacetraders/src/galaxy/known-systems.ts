import { type } from "arktype";
import type { Type } from "arktype";

import { perStorage } from "@projects/local-store/browser-storage";
import type { StorageApi } from "@projects/local-store/browser-storage";
import { createRowCollection } from "@projects/local-store/row-collection";
import type { RowCollection } from "@projects/local-store/row-collection";

// Why a system is known: the agent's HQ is there, one of its ships is, a jump gate the player
// opened connects to it, the player opened it, or looked it up. In the order they're listed.
const KNOWN_REASONS = ["hq", "ship", "gate", "opened", "lookup"] as const;

export type KnownReason = (typeof KNOWN_REASONS)[number];

// One system the player knows of, under the server reset it was seen in. id is the system symbol.
// Shared by every agent of that reset, as the price book is.
export type KnownSystem = { id: string; resetDate: string; reasons: Array<KnownReason> };

const knownSchema: Type<KnownSystem> = type({
  id: "string",
  resetDate: "string",
  reasons: type("'hq' | 'ship' | 'gate' | 'opened' | 'lookup'").array(),
});

export type KnownSystems = { systems: RowCollection<KnownSystem, string> };

export function createKnownSystems(storage: StorageApi): KnownSystems {
  return {
    systems: createRowCollection<KnownSystem, string>({
      storageKey: "spacetraders:systems",
      storage,
      schema: knownSchema,
    }),
  };
}

export const defaultKnownSystems: () => KnownSystems = perStorage(createKnownSystems);

function withReason(reasons: ReadonlyArray<KnownReason>, reason: KnownReason): Array<KnownReason> {
  return KNOWN_REASONS.filter((known) => known === reason || reasons.includes(known));
}

// Records `symbols` as known under `resetDate` for `reason`, merging it into a known system's
// reasons, and drops every other reset's rows. Writes nothing when nothing changes, so a screen
// can call it on every load.
export function knowSystems(
  known: KnownSystems,
  resetDate: string,
  symbols: ReadonlyArray<string>,
  reason: KnownReason,
): void {
  const rows = known.systems.toArray;

  const current = new Map(
    rows.flatMap((row) => (row.resetDate === resetDate ? [[row.id, row] as const] : [])),
  );

  const stale = rows.flatMap((row) => (row.resetDate === resetDate ? [] : [row.id]));

  const changed = [...new Set(symbols)].flatMap((symbol): Array<KnownSystem> => {
    const reasons = current.get(symbol)?.reasons ?? [];

    return reasons.includes(reason)
      ? []
      : [{ id: symbol, resetDate, reasons: withReason(reasons, reason) }];
  });

  const replaced = changed.flatMap((row) => (current.has(row.id) ? [row.id] : []));

  if (stale.length + replaced.length > 0) {
    known.systems.delete([...stale, ...replaced]);
  }

  if (changed.length > 0) {
    known.systems.insert(changed);
  }
}

// The systems known under `resetDate`, by symbol.
export function systemsUnder(
  rows: ReadonlyArray<KnownSystem>,
  resetDate: string,
): ReadonlyArray<KnownSystem> {
  return rows
    .filter((row) => row.resetDate === resetDate)
    .toSorted((a, b) => a.id.localeCompare(b.id))
    .map(({ id, resetDate: reset, reasons }) => ({ id, resetDate: reset, reasons }));
}
