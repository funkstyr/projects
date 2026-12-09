import { assert, constantFrom, double, integer, property } from "fast-check";
import { describe, expect, it } from "vitest";

import { navigateEstimate } from "./travel-estimate";

// Navigate's estimate for any distance, flight mode and engine speed a ship can have: a
// finite number of fuel units and seconds, never under the minimums, never less for a
// longer trip.

const mode = constantFrom("CRUISE", "BURN", "DRIFT", "STEALTH" as const);
const distance = double({ min: 0, max: 100_000, noNaN: true });
const speed = integer({ min: 1, max: 100 });

describe("navigateEstimate", () => {
  it("is finite and at least 1 fuel and the 15 s departure", () => {
    assert(
      property(distance, mode, speed, (d, m, s) => {
        const { fuel, seconds } = navigateEstimate(d, m, s);

        expect(Number.isFinite(fuel) && Number.isFinite(seconds)).toBe(true);
        expect(fuel).toBeGreaterThanOrEqual(1);
        expect(seconds).toBeGreaterThanOrEqual(15);
      }),
    );
  });

  it("never costs less fuel or time for a longer trip", () => {
    assert(
      property(distance, distance, mode, speed, (a, b, m, s) => {
        const [near, far] = a <= b ? [a, b] : [b, a];
        const short = navigateEstimate(near, m, s);
        const long = navigateEstimate(far, m, s);

        expect(long.fuel).toBeGreaterThanOrEqual(short.fuel);
        expect(long.seconds).toBeGreaterThanOrEqual(short.seconds);
      }),
    );
  });

  it("throws rather than promise an endless flight from an engine with no speed", () => {
    expect(() => navigateEstimate(40, "CRUISE", 0)).toThrow(/navigate estimate isn't finite/);
  });
});
