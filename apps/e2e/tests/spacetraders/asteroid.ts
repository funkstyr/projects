import { type } from "arktype";

import type { FixtureEntry } from "./fixture-match";
import { AGENT_SYMBOL, fixtureBody, loadFixture } from "./replay";
import { waypointEntries } from "./waypoints";

export const ASTEROID = "X1-DG43-BE5F";

const GAS_GIANT = "X1-DG43-C40";

// The hand-built survey fixture's time: its surveys expire at 18:15 and 18:30.
export const SURVEY_TIME = new Date("2026-12-07T18:00:00Z");

const shipBody = type({
  data: {
    nav: { status: "string", waypointSymbol: "string", route: { destination: "object" } },
    modules: "object[]",
    cargo: "object",
  },
});

// What a spec lays over the recorded ship besides its nav.
type ShipPatch = { modules?: ReadonlyArray<object>; cargo?: object };

// The recorded command ship in orbit at `waypointSymbol`, the nav's destination naming its type,
// and that waypoint as recorded. The rest of the ship as recorded, but for the fields in `patch`.
function shipOrbiting(
  waypointSymbol: string,
  waypointType: string,
  patch: ShipPatch = {},
): Array<FixtureEntry> {
  const ship = fixtureBody("ship", type({ data: "object" })).data;
  const { nav } = fixtureBody("ship", shipBody).data;

  return [
    {
      method: "GET",
      path: `/my/ships/${AGENT_SYMBOL}-1`,
      status: 200,
      body: {
        data: {
          ...ship,
          nav: {
            ...nav,
            status: "IN_ORBIT",
            waypointSymbol,
            route: {
              ...nav.route,
              destination: { ...nav.route.destination, symbol: waypointSymbol, type: waypointType },
            },
          },
          ...patch,
        },
      },
    },
    ...waypointEntries(waypointSymbol),
  ];
}

// The ship at the system's engineered asteroid (where the recorded navigate flies it): somewhere
// it can Survey and Extract.
export function shipAtAsteroid(): Array<FixtureEntry> {
  return shipOrbiting(ASTEROID, "ENGINEERED_ASTEROID");
}

// The system's jump gate (fixtures/jump-gate.json) and when the hand-built jump runs.
export const GATE = "X1-DG43-I58";

export const JUMP_TIME = new Date("2026-12-07T18:00:00Z");

// The ship in orbit at the system's jump gate: somewhere it can Jump.
export function shipAtGate(): Array<FixtureEntry> {
  return shipOrbiting(GATE, "JUMP_GATE");
}

const systemWaypoints = type({ data: type({ symbol: "string" }).array() });

// Where the jump lands, X1-KV7's gate, as the systems fixture lists it, and its one connection
// (back to X1-DG43's gate): what the ship screen and the navigate dialog read after the jump.
export function jumpArrival(): Array<FixtureEntry> {
  const entry = loadFixture("systems").find(
    ({ path: listed }) => listed === "/systems/X1-KV7/waypoints",
  );

  const arrival = systemWaypoints
    .assert(entry?.body)
    .data.find((waypoint) => waypoint.symbol === "X1-KV7-I52");

  if (arrival === undefined) {
    throw new Error("X1-KV7-I52 is not in the systems fixture");
  }

  const path = "/systems/X1-KV7/waypoints/X1-KV7-I52";

  return [
    { method: "GET", path, status: 200, body: { data: arrival } },
    {
      method: "GET",
      path: `${path}/jump-gate`,
      status: 200,
      body: { data: { symbol: "X1-KV7-I52", connections: [GATE] } },
    },
  ];
}

// The ship at the system's gas giant: somewhere it can Siphon.
export function shipAtGasGiant(): Array<FixtureEntry> {
  return shipOrbiting(GAS_GIANT, "GAS_GIANT");
}

// The ship at the asteroid with an ore refinery fitted (the recorded ships carry none) and 30
// IRON_ORE in the hold: what the hand-built refine fixture refines.
export function shipWithOreRefinery(): Array<FixtureEntry> {
  const { modules, cargo } = fixtureBody("ship", shipBody).data;

  const refinery = {
    symbol: "MODULE_ORE_REFINERY_I",
    name: "Ore Refinery",
    description: "",
    requirements: {},
  };

  const ore = { symbol: "IRON_ORE", name: "Iron Ore", description: "", units: 30 };

  return shipOrbiting(ASTEROID, "ENGINEERED_ASTEROID", {
    modules: [...modules, refinery],
    cargo: { ...cargo, units: 30, inventory: [ore] },
  });
}

const navAndFuel = type({ data: { nav: "object", fuel: "object" } });

// The answer to a flight-mode change for the ship at the asteroid: its nav in `flightMode`.
export function flightModeAtAsteroid(flightMode: string): Array<FixtureEntry> {
  const { nav, fuel } = navAndFuel.assert(shipAtAsteroid()[0]?.body).data;

  return [
    {
      method: "PATCH",
      path: `/my/ships/${AGENT_SYMBOL}-1/nav`,
      status: 200,
      body: { data: { nav: { ...nav, flightMode }, fuel, events: [] } },
    },
  ];
}
