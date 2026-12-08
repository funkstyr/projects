import { expect, it } from "vitest";

import type { Waypoint } from "@projects/spacetraders-api/query";

import { atAsteroid, recordedShip, withStatus } from "../test/ship-fixtures";
import { chartBlock, isUncharted } from "./chart-block";

const uncharted = {
  traits: [{ symbol: "UNCHARTED", name: "Uncharted", description: "" }],
} as const satisfies Pick<Waypoint, "traits">;

const charted = {
  traits: [{ symbol: "MARKETPLACE", name: "Marketplace", description: "" }],
} as const satisfies Pick<Waypoint, "traits">;

it("a waypoint is uncharted while the API marks it UNCHARTED", () => {
  expect(isUncharted(uncharted)).toBe(true);
  expect(isUncharted(charted)).toBe(false);
});

it("Chart runs only at an uncharted waypoint, never in transit", () => {
  const ship = atAsteroid(recordedShip());

  expect(chartBlock(ship, uncharted)).toBeUndefined();
  expect(chartBlock(withStatus(ship, "DOCKED"), uncharted)).toBeUndefined();
  expect(chartBlock(ship, charted)).toBe("Already charted");
  expect(chartBlock(ship, undefined)).toBe("Loading the waypoint");
  expect(chartBlock(ship, undefined, true)).toBe("Waypoint unavailable");
  expect(chartBlock(withStatus(ship, "IN_TRANSIT"), uncharted)).toBe("In transit");
});
