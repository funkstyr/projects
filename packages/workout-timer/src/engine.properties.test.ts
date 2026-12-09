import { array, assert, integer, property, record } from "fast-check";
import { describe, expect, it } from "vitest";

import {
  advancePhase,
  buildPhaseSequence,
  computeState,
  initialAnchor,
  pauseAnchor,
  phaseAt,
  resumeAnchor,
} from "./engine";
import type { EngineAnchor, PhaseDescriptor } from "./engine";

// A set's timer read at arbitrary instants: the countdown never goes up, a pause holds it,
// and no reading falls outside the phase it's in.

const START = 1_000_000;

const config = record({
  rounds: integer({ min: 1, max: 6 }),
  activeSec: integer({ min: 1, max: 90 }),
  restSec: integer({ min: 0, max: 60 }),
  prepSec: integer({ min: 0, max: 15 }),
});

// Milliseconds from the start: past the whole set, and before it.
const offset = integer({ min: -60_000, max: 1_200_000 });

function sequenceFor(set: {
  rounds: number;
  activeSec: number;
  restSec: number;
  prepSec: number;
}): Array<PhaseDescriptor> {
  return buildPhaseSequence({
    kind: "set",
    set: { id: "set-1", name: "Set", createdAt: 0, updatedAt: 0, config: set },
  });
}

// Moves the anchor through every phase that has ended by `now`, as the runner does.
function caughtUp(
  sequence: Array<PhaseDescriptor>,
  anchor: EngineAnchor,
  now: number,
): EngineAnchor {
  let current = anchor;

  while (computeState(sequence, current, now).phaseEnded) {
    current = advancePhase(sequence, current, now);
  }

  return current;
}

describe("the timer engine", () => {
  it("never shows more time left as the clock moves on", () => {
    assert(
      property(config, array(offset, { minLength: 2, maxLength: 20 }), (set, offsets) => {
        const sequence = sequenceFor(set);
        let anchor = initialAnchor(sequence, START);
        let last = Infinity;

        for (const at of offsets.toSorted((a, b) => a - b)) {
          anchor = caughtUp(sequence, anchor, START + at);

          const { totalRemainingMs } = computeState(sequence, anchor, START + at).state;

          expect(totalRemainingMs).toBeLessThanOrEqual(last);
          last = totalRemainingMs;
        }
      }),
    );
  });

  it("keeps a phase's remaining time across a pause, however long", () => {
    assert(
      property(config, offset, integer({ min: 0, max: 3_600_000 }), (set, pausedAt, pausedFor) => {
        const sequence = sequenceFor(set);
        const anchor = caughtUp(sequence, initialAnchor(sequence, START), START + pausedAt);
        const before = computeState(sequence, anchor, START + pausedAt).state.remainingMs;
        const paused = pauseAnchor(sequence, anchor, START + pausedAt);
        const resumedAt = START + pausedAt + pausedFor;

        expect(computeState(sequence, paused, resumedAt).state.remainingMs).toBe(before);
        expect(
          computeState(sequence, resumeAnchor(sequence, paused, resumedAt), resumedAt).state
            .remainingMs,
        ).toBe(before);
      }),
    );
  });

  it("keeps the remaining time within the phase for any jump of the clock, back or forward", () => {
    assert(
      property(config, offset, offset, (set, settledAt, readAt) => {
        const sequence = sequenceFor(set);
        const anchor = caughtUp(sequence, initialAnchor(sequence, START), START + settledAt);
        const { remainingMs } = computeState(sequence, anchor, START + readAt).state;

        expect(remainingMs).toBeGreaterThanOrEqual(0);
        expect(remainingMs).toBeLessThanOrEqual(phaseAt(sequence, anchor.phaseIndex).durationMs);
      }),
    );
  });
});
