import { useState } from "react";

import { lastTributeStep } from "./tribute-banner";
import type { TributeStep } from "./tribute-banner";
import type { ShownTribute } from "./tribute-bundle";

// What a tribute's progress is, for telling a new step from the same one drawn again (a Room
// sends a fresh Table object for every change, a chat line included).
function progressKey(t: ShownTribute | null): string {
  if (t === null) {
    return "";
  }

  const { received, missed, phase, returnsRemaining } = t.current;

  return `${t.role}:${received.length}:${missed.length}:${phase}:${returnsRemaining}`;
}

// How many asks the tribute has answered, hit or miss.
function asks(t: ShownTribute | null): number {
  return t === null ? 0 : t.current.received.length + t.current.missed.length;
}

type Seen = { key: string; tribute: ShownTribute | null; last: TributeStep | null };

// The latest ask of the tribute in progress, kept until the next one, so the banner can say how
// it went. None once the Queen's tribute takes over from the King's, or the tribute ends.
export function useLastTributeStep(tribute: ShownTribute | null): TributeStep | null {
  const key = progressKey(tribute);

  const [seen, setSeen] = useState<Seen>({ key, tribute, last: null });

  if (key === seen.key) {
    return seen.last;
  }

  const step = lastTributeStep(seen.tribute, tribute);
  const sameTribute = tribute !== null && seen.tribute?.role === tribute.role;

  // Kept across a redraw or a return, but not past asks it can't tell apart (two in one change).
  const asksMoved = asks(tribute) !== asks(seen.tribute);
  const last = step ?? (sameTribute && !asksMoved ? seen.last : null);

  // Remembers what this render showed, React's pattern for state from the previous render.
  setSeen({ key, tribute, last });

  return last;
}
