import { type } from "arktype";

import type { FixtureEntry } from "./fixture-match";
import { AGENT_SYMBOL, fixtureBody } from "./replay";

export const ASTEROID = "X1-DG43-BE5F";

const GAS_GIANT = "X1-DG43-C40";

// The hand-built survey fixture's time: its surveys expire at 18:15 and 18:30.
export const SURVEY_TIME = new Date("2026-12-07T18:00:00Z");

const shipBody = type({
  data: {
    nav: { status: "string", waypointSymbol: "string", route: { destination: "object" } },
  },
});

// The recorded command ship in orbit at `waypointSymbol`, the nav's destination naming its type.
// The rest of the ship as recorded.
function shipOrbiting(waypointSymbol: string, waypointType: string): Array<FixtureEntry> {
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
        },
      },
    },
  ];
}

// The ship at the system's engineered asteroid (where the recorded navigate flies it): somewhere
// it can Survey and Extract.
export function shipAtAsteroid(): Array<FixtureEntry> {
  return shipOrbiting(ASTEROID, "ENGINEERED_ASTEROID");
}

// The ship at the system's gas giant: somewhere it can Siphon.
export function shipAtGasGiant(): Array<FixtureEntry> {
  return shipOrbiting(GAS_GIANT, "GAS_GIANT");
}
