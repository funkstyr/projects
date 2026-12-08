import { useEffect, useState } from "react";

const MINUTE_MS = 60_000;

// The current time, refreshed every `tickMs` (a minute by default): enough for "12 minutes ago".
export function useNow(tickMs: number = MINUTE_MS): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, tickMs);

    return () => {
      clearInterval(timer);
    };
  }, [tickMs]);

  return now;
}
