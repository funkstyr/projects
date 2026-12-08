import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { useLiveQuery } from "@tanstack/react-db";

import { activeAgent, defaultSessionStore } from "../session/session-store";
import { formatAge } from "../time/format-age";
import { defaultPriceBook, lastSeen } from "./price-book";

const TICK_MS = 60_000;

// "Prices seen 12 minutes ago" for a market no ship is at, from the saved prices; nothing if
// no ship has seen them under this server reset.
export function PricesSeen({ waypointSymbol }: { waypointSymbol: string }): ReactElement | null {
  const book = defaultPriceBook();

  // Re-renders when the saved prices change.
  useLiveQuery(() => book.prices, [book]);

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);

    return () => {
      clearInterval(timer);
    };
  }, []);

  const resetDate = activeAgent(defaultSessionStore())?.resetDate;
  const seenAt = resetDate === undefined ? undefined : lastSeen(book, waypointSymbol, resetDate);

  if (seenAt === undefined) {
    return null;
  }

  return <p className="text-muted-foreground text-xs">Prices seen {formatAge(seenAt, now)}</p>;
}
