import { type } from "arktype";

import type { FixtureEntry } from "./fixture-match";
import { fixtureBodies } from "./replay";

const SYSTEM = "X1-DG43";

const page = type({ data: type({ symbol: "string" }).array() });

// GET /systems/X1-DG43/waypoints/<symbol> for each of `symbols`, as the recorded waypoint list has
// it: the ship screen asks for the waypoint its ship is at (Chart reads whether it's uncharted).
export function waypointEntries(...symbols: ReadonlyArray<string>): Array<FixtureEntry> {
  const listed = fixtureBodies("system-waypoints", page).flatMap((body) => body.data);

  return symbols.map((symbol) => {
    const waypoint = listed.find((entry) => entry.symbol === symbol);

    if (waypoint === undefined) {
      throw new Error(`${symbol} is not in the recorded waypoint list`);
    }

    return {
      method: "GET",
      path: `/systems/${SYSTEM}/waypoints/${symbol}`,
      status: 200,
      body: { data: waypoint },
    };
  });
}
