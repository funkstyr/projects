import type { Waypoint, WaypointType } from "@projects/spacetraders-api/query";

import { loadFixture } from "./fixture-fetch";
import type { Fixture } from "./fixture-fetch";

const PAGE_LIMIT = 20;

function isWaypointBody(body: unknown): body is { data: Waypoint } {
  return (
    body instanceof Object &&
    "data" in body &&
    body.data instanceof Object &&
    "symbol" in body.data &&
    "traits" in body.data
  );
}

// The recorded waypoint (`waypoint` fixture: X1-DG43-A1, a PLANET with a MARKETPLACE), or the
// first entry of another fixture (`jump-gate`: the gate X1-DG43-I58, under construction).
export function recordedWaypoint(fixture = "waypoint"): Waypoint {
  const body = loadFixture(fixture)[0]?.body;

  if (!isWaypointBody(body)) {
    throw new Error(`Fixture ${fixture} holds no waypoint`);
  }

  return body.data;
}

export function waypointFixture(waypoint: Waypoint): Fixture {
  return [
    {
      method: "GET",
      path: `/systems/${waypoint.systemSymbol}/waypoints/${waypoint.symbol}`,
      status: 200,
      body: { data: waypoint },
    },
  ];
}

// `count` waypoints of a made-up system, every third one a MOON, the rest PLANETs.
export function syntheticWaypoints(systemSymbol: string, count: number): Array<Waypoint> {
  const base = recordedWaypoint();

  return Array.from({ length: count }, (_, i) => {
    const type: WaypointType = i % 3 === 2 ? "MOON" : "PLANET";

    return {
      ...base,
      symbol: `${systemSymbol}-W${i + 1}`,
      systemSymbol,
      type,
      x: i * 3,
      y: -i * 2,
      orbitals: [],
    };
  });
}

// The waypoints served as the paged list endpoint (limit 20, pages from 1).
export function waypointPages(systemSymbol: string, waypoints: ReadonlyArray<Waypoint>): Fixture {
  const pages = Math.max(1, Math.ceil(waypoints.length / PAGE_LIMIT));

  return Array.from({ length: pages }, (_, i) => ({
    method: "GET",
    path: `/systems/${systemSymbol}/waypoints?page=${i + 1}&limit=${PAGE_LIMIT}`,
    status: 200,
    body: {
      data: waypoints.slice(i * PAGE_LIMIT, (i + 1) * PAGE_LIMIT),
      meta: { total: waypoints.length, page: i + 1, limit: PAGE_LIMIT },
    },
  }));
}
