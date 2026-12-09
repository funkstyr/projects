import type { Ship, ShipModule, TradeSymbol } from "@projects/spacetraders-api/query";

import { loadFixture } from "./fixture-fetch";
import type { Fixture } from "./fixture-fetch";

export const SHIP_SYMBOL = "PRJ-FX-XDKL258-1";

export const SHIP_PATH = `/my/ships/${SHIP_SYMBOL}`;

// Fixtures are recorded responses of the generated API types; checking the shape's anchor
// fields stands in for a full schema.
function isShip(value: unknown): value is Ship {
  return value instanceof Object && "symbol" in value && "nav" in value && "cargo" in value;
}

function isShipBody(body: unknown): body is { data: Ship } {
  return body instanceof Object && "data" in body && isShip(body.data);
}

function isFleetBody(body: unknown): body is { data: Array<Ship> } {
  return (
    body instanceof Object && "data" in body && Array.isArray(body.data) && body.data.every(isShip)
  );
}

// A recorded ship (the `ship` fixture by default), as typed data a test can reshape.
export function recordedShip(name = "ship"): Ship {
  const body = loadFixture(name)[0]?.body;

  if (!isShipBody(body)) {
    throw new Error(`Fixture ${name} holds no ship`);
  }

  return body.data;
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

export function shipFixture(ship: Ship): Fixture {
  return [{ method: "GET", path: `/my/ships/${ship.symbol}`, status: 200, body: { data: ship } }];
}

// The ship in orbit at a waypoint of the recorded system, the nav's destination naming its type.
function orbitingAt(
  ship: Ship,
  symbol: string,
  type: Ship["nav"]["route"]["destination"]["type"],
): Ship {
  const inOrbit = withStatus(ship, "IN_ORBIT");

  const destination = { ...inOrbit.nav.route.destination, symbol, type };

  return {
    ...inOrbit,
    nav: {
      ...inOrbit.nav,
      waypointSymbol: symbol,
      route: { ...inOrbit.nav.route, destination },
    },
  };
}

// The ship in orbit at X1-DG43-BE5F, the recorded system's engineered asteroid (where the
// recorded navigate flies it): somewhere Survey and Extract can run.
export function atAsteroid(ship: Ship): Ship {
  return orbitingAt(ship, "X1-DG43-BE5F", "ENGINEERED_ASTEROID");
}

// The ship in orbit at X1-DG43-C40, the recorded system's gas giant: somewhere Siphon can run.
export function atGasGiant(ship: Ship): Ship {
  return orbitingAt(ship, "X1-DG43-C40", "GAS_GIANT");
}

// The ship in orbit at X1-DG43-I58, the recorded system's jump gate (fixtures/jump-gate.json):
// somewhere it can Jump.
export function atGate(ship: Ship): Ship {
  return orbitingAt(ship, "X1-DG43-I58", "JUMP_GATE");
}

// The ship with one more module fitted (the recorded ships carry no refinery).
export function withModule(ship: Ship, symbol: ShipModule["symbol"]): Ship {
  return {
    ...ship,
    modules: [...ship.modules, { symbol, name: symbol, description: "", requirements: {} }],
  };
}

// The ship's hold holding only `units` of `symbol`.
export function holding(ship: Ship, symbol: TradeSymbol, units: number): Ship {
  return {
    ...ship,
    cargo: {
      ...ship.cargo,
      units,
      inventory: [{ symbol, name: symbol, description: "", units }],
    },
  };
}
