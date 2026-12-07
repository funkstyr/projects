export type Clock = { now(): number; sleep(ms: number): Promise<void> };

type BucketOptions = { perSecond: number; burst: number; clock: Clock };

type FetchOptions = {
  perSecond?: number;
  burst?: number;
  maxRetries?: number;
  clock?: Clock;
};

const FALLBACK_RETRY_MS = 1000;

const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) =>
    new Promise((resolve) => {
      setTimeout(resolve, ms);
    }),
};

export type TokenBucket = { take(): Promise<void> };

export function createTokenBucket(options: BucketOptions): TokenBucket {
  const { perSecond, burst, clock } = options;

  let tokens = burst;
  let last = clock.now();
  let queue: Promise<void> = Promise.resolve();

  function refill(): void {
    const now = clock.now();
    tokens = Math.min(burst, tokens + ((now - last) / 1000) * perSecond);
    last = now;
  }

  async function acquire(): Promise<void> {
    refill();

    if (tokens < 1) {
      await clock.sleep(Math.ceil(((1 - tokens) / perSecond) * 1000));
      refill();
    }

    tokens = Math.max(0, tokens - 1);
  }

  return {
    take() {
      const next = queue.then(acquire);
      queue = next;

      return next;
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

  return seconds * 1000;
}

export function rateLimitedFetch(base: typeof fetch, options: FetchOptions = {}): typeof fetch {
  const { perSecond = 2, burst = 30, maxRetries = 3, clock = realClock } = options;
  const bucket = createTokenBucket({ perSecond, burst, clock });

  async function attempt(
    input: Parameters<typeof fetch>[0],
    init: Parameters<typeof fetch>[1],
    retriesLeft: number,
  ): Promise<Response> {
    await bucket.take();

    // A Request body is single-use: send a clone so the original stays reusable for retries.
    const res = await base(input instanceof Request ? input.clone() : input, init);

    if (res.status !== 429 || retriesLeft <= 0) {
      return res;
    }

    await res.body?.cancel();
    await clock.sleep(retryAfterMs(res));

    return attempt(input, init, retriesLeft - 1);
  }

  return (input, init) => attempt(input, init, maxRetries);
}
