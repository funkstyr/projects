import { describe, expect, it } from "vitest";

import type { Ship, System } from "@projects/spacetraders-api/query";

import { loadFixture } from "../test/fixture-fetch";
import { recordedShip, withModule } from "../test/ship-fixtures";
import { canWarp, warpItems } from "./warp-items";

function isSystemBody(body: unknown): body is { data: System } {
  return (
    body instanceof Object &&
    "data" in body &&
    body.data instanceof Object &&
    "sectorSymbol" in body.data
  );
}

// The systems fixture's three: X1-DG43 (the ship's), X1-KV7 500 away, X1-QZ2 508 away.
const SYSTEMS: Array<System> = loadFixture("systems").flatMap(({ body }) =>
  isSystemBody(body) ? [body.data] : [],
);

function withFuel(ship: Ship, current: number): Ship {
  return {
    ...ship,
    fuel: { ...ship.fuel, current, capacity: Math.max(current, ship.fuel.capacity) },
  };
}

describe("canWarp", () => {
  it("is true with a warp drive fitted", () => {
    expect(canWarp(withModule(recordedShip(), "MODULE_WARP_DRIVE_I"))).toBe(true);
  });

  it("is false without one", () => {
    expect(canWarp(recordedShip())).toBe(false);
  });
});

describe("warpItems", () => {
  it("lists each other known system with its estimated fuel and time", () => {
    const ship = withFuel(recordedShip(), 600);

    expect(warpItems(SYSTEMS, "X1-DG43", ship)).toEqual([
      { value: "X1-KV7", label: "X1-KV7 · ~500 fuel · ~11m 49s (est.)", disabled: false },
      { value: "X1-QZ2", label: "X1-QZ2 · ~508 fuel · ~12m 1s (est.)", disabled: false },
    ]);
  });

  it("disables a system the tank can't reach", () => {
    const [kv7, qz2] = warpItems(SYSTEMS, "X1-DG43", withFuel(recordedShip(), 505));

    expect(kv7?.disabled).toBe(false);
    expect(qz2).toEqual({
      value: "X1-QZ2",
      label: "X1-QZ2 · Not enough fuel (~508)",
      disabled: true,
    });
  });

  it("offers nothing while the ship's own system hasn't loaded", () => {
    expect(warpItems(SYSTEMS.slice(1), "X1-DG43", withFuel(recordedShip(), 600))).toEqual([]);
  });
});
