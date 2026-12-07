import { it } from "@effect/vitest";
import { Clock, Duration, Effect } from "effect";
import { describe, expect } from "vitest";

import { clockFromNow } from "./actor-clock";

describe("clockFromNow", () => {
  it.effect("Clock.currentTimeMillis reads the injected now", () =>
    Effect.gen(function* () {
      let t = 42;

      const read = Clock.currentTimeMillis.pipe(
        Effect.provideService(
          Clock.Clock,
          clockFromNow(() => t),
        ),
      );

      expect(yield* read).toBe(42);

      t = 1000;

      expect(yield* read).toBe(1000);
    }),
  );

  it.effect("nanosecond reads are the injected millis scaled up", () =>
    Effect.gen(function* () {
      const clock = clockFromNow(() => 7);

      expect(yield* clock.currentTimeNanos).toBe(7_000_000n);
      expect(yield* clock.monotonicTimeNanos).toBe(7_000_000n);
      expect(yield* clock.currentTimeMillis).toBe(7);
      expect(clock.currentTimeNanosUnsafe()).toBe(7_000_000n);
      expect(clock.monotonicTimeNanosUnsafe()).toBe(7_000_000n);
      expect(clock.currentTimeMillisUnsafe()).toBe(7);
    }),
  );

  it.effect("sleep resolves after the requested duration", () =>
    Effect.gen(function* () {
      const clock = clockFromNow(() => 0);
      const startedAt = performance.now();

      yield* clock.sleep(Duration.millis(5));

      expect(performance.now() - startedAt).toBeGreaterThanOrEqual(4);
    }),
  );
});
