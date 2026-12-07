import { useEffect, useRef, useState } from "react";

import { formatRemaining, remainingMs } from "./countdown";

export type Countdown = { ms: number; label: string; done: boolean };

const TICK_MS = 1000;

export function useCountdown(until: string | undefined, onEnd: () => void): Countdown {
  const [now, setNow] = useState(() => Date.now());

  const onEndRef = useRef(onEnd);
  const firedFor = useRef<string | undefined>(undefined);

  const ms = until === undefined ? 0 : remainingMs(until, now);
  const done = ms === 0;

  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    if (until === undefined || done) {
      return undefined;
    }

    const tick = () => {
      setNow(Date.now());
    };

    // A new `until` counts from the current time at once, not from the last tick (up to a
    // second old). A stale `now` only overstates what's left, so a `done` countdown is done.
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, TICK_MS);

    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [until, done]);

  useEffect(() => {
    if (until === undefined || !done || firedFor.current === until) {
      return;
    }

    firedFor.current = until;
    onEndRef.current();
  }, [until, done]);

  return { ms, label: formatRemaining(ms), done };
}
