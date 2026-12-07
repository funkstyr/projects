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

    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);

    return () => {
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
