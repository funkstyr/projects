import { afterEach, describe, expect, it, vi } from "vitest";

import { createTokenBucket, rateLimitedFetch } from "./rate-limit";
import type { Clock } from "./rate-limit";

function fakeClock(): Clock & { time: number } {
  const clock = {
    time: 0,
    now: () => clock.time,
    sleep: (ms: number) => {
      clock.time += ms;

      return Promise.resolve();
    },
  };

  return clock;
}

function bucket(clock: Clock) {
  return createTokenBucket({ perSecond: 2, burst: 30, clock });
}

function scriptedFetch(responses: Array<Response>) {
  const calls: Array<number> = [];

  // SAFETY: the stub ignores its arguments, so only the call signature of fetch matters here.
  const base = ((): Promise<Response> => {
    calls.push(calls.length);
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];

    return Promise.resolve(next!.clone());
  }) as typeof fetch;

  return { base, calls };
}

function tooMany(retryAfter?: string): Response {
  const headers = new Headers();

  if (retryAfter !== undefined) {
    headers.set("Retry-After", retryAfter);
  }

  return new Response(null, { status: 429, headers });
}

function takeMany(b: { take: () => Promise<void> }, count: number): Promise<Array<void>> {
  return Promise.all(Array.from({ length: count }, () => b.take()));
}

describe("createTokenBucket", () => {
  it("lets a burst of 30 through without waiting", async () => {
    const clock = fakeClock();
    const b = bucket(clock);

    await takeMany(b, 30);

    expect(clock.time).toBe(0);
  });

  it("spaces 35 concurrent takes so the last resolves at 2500ms", async () => {
    const clock = fakeClock();
    const b = bucket(clock);

    await takeMany(b, 35);

    expect(clock.time).toBe(2500);
  });

  it("waits 500ms per request after the burst", async () => {
    const clock = fakeClock();
    const b = bucket(clock);

    await takeMany(b, 30);

    await b.take();
    expect(clock.time).toBe(500);

    await b.take();
    expect(clock.time).toBe(1000);
  });

  it("refills while idle", async () => {
    const clock = fakeClock();
    const b = bucket(clock);

    await takeMany(b, 30);

    await clock.sleep(15_000);
    await takeMany(b, 30);

    expect(clock.time).toBe(15_000);
  });
});

describe("rateLimitedFetch", () => {
  it("retries a 429 after Retry-After seconds", async () => {
    const clock = fakeClock();
    const { base, calls } = scriptedFetch([tooMany("2"), new Response("ok", { status: 200 })]);

    const res = await rateLimitedFetch(base, { clock })("https://x.test");

    expect(res.status).toBe(200);
    expect(clock.time).toBeGreaterThanOrEqual(2000);
    expect(calls).toHaveLength(2);
  });

  it("gives up after maxRetries and returns the 429", async () => {
    const clock = fakeClock();
    const { base, calls } = scriptedFetch([tooMany("1")]);

    const res = await rateLimitedFetch(base, { clock })("https://x.test");

    expect(res.status).toBe(429);
    expect(calls).toHaveLength(4);
  });

  it.each([undefined, "soon"])("falls back to 1s when Retry-After is %s", async (header) => {
    const clock = fakeClock();
    const { base } = scriptedFetch([tooMany(header), new Response("ok")]);

    await rateLimitedFetch(base, { clock })("https://x.test");

    expect(clock.time).toBe(1000);
  });

  it("treats Retry-After 0 as zero seconds", async () => {
    const clock = fakeClock();
    const { base } = scriptedFetch([tooMany("0"), new Response("ok")]);

    await rateLimitedFetch(base, { clock })("https://x.test");

    expect(clock.time).toBe(0);
  });

  it("resends the body of a POST Request on retry", async () => {
    const clock = fakeClock();
    const bodies: Array<string> = [];

    // SAFETY: the stub only reads the Request passed in; no other fetch behavior is used.
    const base = (async (input: RequestInfo | URL) => {
      bodies.push(await new Request(input).text());

      return bodies.length === 1 ? tooMany("1") : new Response("ok");
    }) as typeof fetch;

    const request = new Request("https://x.test", { method: "POST", body: '{"a":1}' });

    const res = await rateLimitedFetch(base, { clock })(request);

    expect(res.status).toBe(200);
    expect(bodies).toEqual(['{"a":1}', '{"a":1}']);
  });
});

describe("rateLimitedFetch while queued", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("rejects a queued request with an AbortError as soon as its signal aborts", async () => {
    vi.useFakeTimers();
    const { base, calls } = scriptedFetch([new Response("ok")]);
    const limited = rateLimitedFetch(base, { perSecond: 1, burst: 1 });
    const controller = new AbortController();

    await limited("https://x.test/first");
    const queued = limited("https://x.test/queued", { signal: controller.signal });
    controller.abort();

    await expect(queued).rejects.toMatchObject({ name: "AbortError" });
    expect(calls).toHaveLength(1);
  });

  it("an aborted request leaves the queue: the next one gets its turn", async () => {
    vi.useFakeTimers();
    const { base, calls } = scriptedFetch([new Response("ok")]);
    const limited = rateLimitedFetch(base, { perSecond: 1, burst: 1 });
    const controller = new AbortController();

    await limited("https://x.test/first");
    const aborted = limited(new Request("https://x.test/a", { signal: controller.signal }));
    const next = limited("https://x.test/next");
    controller.abort();

    await expect(aborted).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(1000);

    await expect(next).resolves.toMatchObject({ status: 200 });
    expect(calls).toHaveLength(2);
  });

  it("an already aborted signal rejects without sending", async () => {
    const { base, calls } = scriptedFetch([new Response("ok")]);

    const sent = rateLimitedFetch(base)("https://x.test", { signal: AbortSignal.abort() });

    await expect(sent).rejects.toMatchObject({ name: "AbortError" });
    expect(calls).toHaveLength(0);
  });
});

describe("rateLimitedFetch Retry-After", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("an abort during the Retry-After wait rejects at once and clears the timer", async () => {
    vi.useFakeTimers();
    const { base, calls } = scriptedFetch([tooMany("30"), new Response("ok")]);
    const controller = new AbortController();

    const sent = rateLimitedFetch(base)("https://x.test", { signal: controller.signal });
    const settled = Promise.allSettled([sent]);

    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(1);

    controller.abort();

    expect(await settled).toMatchObject([{ status: "rejected", reason: { name: "AbortError" } }]);
    expect(vi.getTimerCount()).toBe(0);
    expect(calls).toHaveLength(1);
  });

  it("caps a long Retry-After at 60s", async () => {
    const clock = fakeClock();
    const { base } = scriptedFetch([tooMany("3600"), new Response("ok")]);

    await rateLimitedFetch(base, { clock })("https://x.test");

    expect(clock.time).toBe(60_000);
  });

  it("cancels the 429 body before retrying", async () => {
    const clock = fakeClock();
    const limited = new Response("slow down", { status: 429, headers: { "Retry-After": "1" } });
    const responses = [limited, new Response("ok")];

    // SAFETY: the stub ignores its arguments, so only the call signature of fetch matters here.
    const base = (() => Promise.resolve(responses.shift()!)) as typeof fetch;

    await rateLimitedFetch(base, { clock })("https://x.test");

    expect(limited.bodyUsed).toBe(true);
  });
});
