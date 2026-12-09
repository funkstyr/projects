// sleep(ms, signal) rejects with the signal's reason, its timer cleared, once the signal aborts.
export type Clock = {
  now: () => number;
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
};

type BucketOptions = { perSecond: number; burst: number; clock: Clock };

type FetchOptions = {
  perSecond?: number;
  burst?: number;
  maxRetries?: number;
  clock?: Clock;
};

const FALLBACK_RETRY_MS = 1000;

// A Retry-After past this is the server's mistake or a long outage: try again after a minute.
const MAX_RETRY_MS = 60_000;

const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms, signal) =>
    new Promise((resolve, reject) => {
      if (signal?.aborted === true) {
        reject(signal.reason);

        return;
      }

      const onAbort = (): void => {
        clearTimeout(timer);
        reject(signal?.reason);
      };

      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);

      signal?.addEventListener("abort", onAbort, { once: true });
    }),
};

// take(signal) resolves when a token is free; an aborted signal rejects it at once and drops it
// from the queue, so it never spends a token.
export type TokenBucket = { take: (signal?: AbortSignal) => Promise<void> };

export function createTokenBucket(options: BucketOptions): TokenBucket {
  const { perSecond, burst, clock } = options;

  let tokens = burst;
  let last = clock.now();
  let pumping = false;
  const waiters: Array<() => void> = [];

  function refill(): void {
    const now = clock.now();
    tokens = Math.min(burst, tokens + ((now - last) / 1000) * perSecond);
    last = now;
  }

  // Grants every waiter a token can serve, then sleeps until the next token while any wait.
  function pump(): void {
    refill();

    while (waiters.length > 0 && tokens >= 1) {
      tokens -= 1;
      waiters.shift()?.();
    }

    pumping = waiters.length > 0;

    if (pumping) {
      void clock.sleep(Math.ceil(((1 - tokens) / perSecond) * 1000)).then(pump);
    }
  }

  return {
    take(signal) {
      if (signal?.aborted === true) {
        return Promise.reject(signal.reason);
      }

      return new Promise<void>((resolve, reject) => {
        const grant = (): void => {
          signal?.removeEventListener("abort", onAbort);
          resolve();
        };

        const onAbort = (): void => {
          waiters.splice(waiters.indexOf(grant), 1);
          reject(signal?.reason);
        };

        signal?.addEventListener("abort", onAbort, { once: true });
        waiters.push(grant);

        if (!pumping) {
          pump();
        }
      });
    },
  };
}

function retryAfterMs(res: Response): number {
  const header = res.headers.get("Retry-After");

  if (header === null || header.trim() === "") {
    return FALLBACK_RETRY_MS;
  }

  const seconds = Number(header);

  if (!Number.isFinite(seconds) || seconds < 0) {
    return FALLBACK_RETRY_MS;
  }

  return Math.min(seconds * 1000, MAX_RETRY_MS);
}

export function rateLimitedFetch(base: typeof fetch, options: FetchOptions = {}): typeof fetch {
  const { perSecond = 2, burst = 30, maxRetries = 3, clock = realClock } = options;
  const bucket = createTokenBucket({ perSecond, burst, clock });

  async function attempt(
    input: Parameters<typeof fetch>[0],
    init: Parameters<typeof fetch>[1],
    retriesLeft: number,
  ): Promise<Response> {
    const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    await bucket.take(signal ?? undefined);

    // A Request body is single-use: send a clone so the original stays reusable for retries.
    const res = await base(input instanceof Request ? input.clone() : input, init);

    if (res.status !== 429 || retriesLeft <= 0) {
      return res;
    }

    await res.body?.cancel();
    await clock.sleep(retryAfterMs(res), signal ?? undefined);

    return attempt(input, init, retriesLeft - 1);
  }

  return (input, init) => attempt(input, init, maxRetries);
}
