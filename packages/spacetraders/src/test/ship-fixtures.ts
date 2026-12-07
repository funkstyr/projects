import type { Ship } from "@projects/spacetraders-api/query";

import { loadFixture } from "./fixture-fetch";

export const SHIP_SYMBOL = "PRJ-FX-XDKL258-1";

// Fixtures are recorded responses of the generated API types; checking the shape's anchor
// fields stands in for a full schema.
function isShip(value: unknown): value is Ship {
  return value instanceof Object && "symbol" in value && "nav" in value && "cargo" in value;
}

function isFleetBody(body: unknown): body is { data: Array<Ship> } {
  return (
    body instanceof Object && "data" in body && Array.isArray(body.data) && body.data.every(isShip)
  );
}

// The recorded fleet (`my-ships` fixture).
export function recordedShips(): Array<Ship> {
  const body = loadFixture("my-ships")[0]?.body;

  if (!isFleetBody(body)) {
    throw new Error("Fixture my-ships holds no ships");
  }

  return body.data;
}

export function withStatus(ship: Ship, status: Ship["nav"]["status"]): Ship {
  return { ...ship, nav: { ...ship.nav, status } };
}
