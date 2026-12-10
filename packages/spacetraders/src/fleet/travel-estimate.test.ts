import { expect, it } from "vitest";

import { canAfford, navigateEstimate, travelDistance, warpEstimate } from "./travel-estimate";

// The recorded flight: X1-DG43-A1 (20, -18) to X1-DG43-BE5F (13, 25) at engine speed 36, in
// CRUISE, used 44 fuel and took 46 s (fixtures/navigate.json).
const A1 = { x: 20, y: -18 };
const BE5F = { x: 13, y: 25 };
const SPEED = 36;

it("distance is the straight line between coordinates", () => {
  expect(travelDistance(A1, BE5F)).toBeCloseTo(43.566, 3);
  expect(travelDistance(A1, A1)).toBe(0);
});

it("CRUISE matches the recorded flight", () => {
  expect(navigateEstimate(travelDistance(A1, BE5F), "CRUISE", SPEED)).toEqual({
    fuel: 44,
    seconds: 46,
  });
});

it("each flight mode's fuel and time, worked from the formulas", () => {
  const distance = travelDistance(A1, BE5F);

  // 44 × 12.5 / 36 + 15 = 30.3; 44 × 250 / 36 + 15 = 320.6; 44 × 30 / 36 + 15 = 51.7.
  expect(navigateEstimate(distance, "BURN", SPEED)).toEqual({ fuel: 88, seconds: 30 });
  expect(navigateEstimate(distance, "DRIFT", SPEED)).toEqual({ fuel: 1, seconds: 321 });
  expect(navigateEstimate(distance, "STEALTH", SPEED)).toEqual({ fuel: 44, seconds: 52 });
});

it("zero distance (an orbital at the same coordinates) counts as one unit", () => {
  // 1 × 25 / 36 + 15 = 15.7.
  expect(navigateEstimate(0, "CRUISE", SPEED)).toEqual({ fuel: 1, seconds: 16 });
});

it("a ship can afford a flight its tank covers; one with no tank always can", () => {
  expect(canAfford({ current: 44, capacity: 400 }, 44)).toBe(true);
  expect(canAfford({ current: 30, capacity: 400 }, 44)).toBe(false);
  expect(canAfford({ current: 0, capacity: 0 }, 44)).toBe(true);
});

// X1-DG43 (-4210, 7310) to X1-KV7 (-4510, 7710), 500 apart (fixtures/systems.json).
it("a warp takes twice a navigate's time over the same distance, for the same fuel", () => {
  // 500 × 50 / 36 + 15 = 709.4; 500 × 25 / 36 + 15 = 362.2; 500 × 300 / 36 + 15 = 4181.7.
  expect(warpEstimate(500, "CRUISE", SPEED)).toEqual({ fuel: 500, seconds: 709 });
  expect(warpEstimate(500, "BURN", SPEED)).toEqual({ fuel: 1000, seconds: 362 });
  expect(warpEstimate(500, "DRIFT", SPEED)).toEqual({ fuel: 1, seconds: 4182 });
  expect(warpEstimate(500, "STEALTH", SPEED)).toEqual({ fuel: 500, seconds: 709 });
});
