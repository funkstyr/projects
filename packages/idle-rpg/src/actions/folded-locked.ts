import type { StartRefusal } from "../engine/engine";

// Which Actions of a list fold to one line: every Level-locked one but the first, so the next
// unlock shows in full and the rest show only their Level. One flag per refusal, in order.
export function foldedLocked(refusals: ReadonlyArray<StartRefusal | null>): ReadonlyArray<boolean> {
  const first = refusals.findIndex((refusal) => refusal?.kind === "level");

  return refusals.map((refusal, index) => refusal?.kind === "level" && index > first);
}
