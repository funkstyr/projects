import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Ship } from "@projects/spacetraders-api/query";

import { ALL_SHIPS_KEY } from "../fleet/all-ships-query";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { SHIP_SYMBOL, recordedShip, recordedShips } from "../test/ship-fixtures";
import { spyFetch } from "../test/spy-fetch";
import {
  recordedWaypoint,
  syntheticWaypoints,
  waypointFixture,
  waypointPages,
} from "../test/waypoint-fixtures";
import { SystemScreen } from "./system-screen";
import { WaypointScreen } from "./waypoint-screen";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

const SYSTEM = "X1-TEST";

const waypoints = syntheticWaypoints(SYSTEM, 45);

// The first recorded ship, docked at the made-up system's first waypoint.
function shipsIn(systemSymbol: string): Array<Ship> {
  const [first, ...rest] = recordedShips();

  if (first === undefined) {
    return rest;
  }

  const nav = { ...first.nav, systemSymbol, waypointSymbol: `${systemSymbol}-W1` };

  return [{ ...first, nav }, ...rest];
}

const myShips: Fixture = [
  {
    method: "GET",
    path: "/my/ships?page=1&limit=20",
    status: 200,
    body: { data: shipsIn(SYSTEM), meta: { total: 2, page: 1, limit: 20 } },
  },
];

function tableSymbols(): Array<string> {
  const table = screen.getByRole("table");

  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent ?? "");
}

// One 429 (Retry-After: 0) for the first request, then the wrapped fetch.
function throttledOnce(inner: typeof fetch): typeof fetch {
  let throttled = false;

  const handler = (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    if (!throttled) {
      throttled = true;

      return Promise.resolve(
        new Response(JSON.stringify({ error: { message: "Too many requests", code: 429 } }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        }),
      );
    }

    return inner(input, init);
  };

  return Object.assign(handler, { preconnect: () => undefined });
}

describe("SystemScreen", () => {
  it("a 45-row system queues without a 429 reaching the UI", async () => {
    saveAgent(defaultSessionStore(), agent);

    renderSt(
      <SystemScreen systemSymbol={SYSTEM} />,
      throttledOnce(fixtureFetch(waypointPages(SYSTEM, waypoints), myShips)),
    );

    await waitFor(() => {
      expect(tableSymbols()).toHaveLength(45);
    });

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("type filter passes type to the API", async () => {
    saveAgent(defaultSessionStore(), agent);

    const moons = waypoints.filter((waypoint) => waypoint.type === "MOON");

    const spy = spyFetch(
      fixtureFetch(
        waypointPages(SYSTEM, waypoints),
        waypointPages(SYSTEM, moons, "&type=MOON"),
        myShips,
      ),
    );

    renderSt(<SystemScreen systemSymbol={SYSTEM} />, spy.fetch);

    await waitFor(() => {
      expect(tableSymbols()).toHaveLength(45);
    });

    fireEvent.click(screen.getByRole("combobox", { name: "Type" }));
    fireEvent.click(screen.getByRole("option", { name: "MOON" }));

    await waitFor(() => {
      expect(tableSymbols()).toEqual(moons.map((moon) => moon.symbol));
    });

    // Page 1 unfiltered, then page 1 with the type: the filter ran on the server.
    expect(spy.count("GET", `/systems/${SYSTEM}/waypoints`)).toBe(4);
  });

  it("waypoint rows link to the waypoint and count ships here", async () => {
    saveAgent(defaultSessionStore(), agent);

    renderSt(
      <SystemScreen systemSymbol={SYSTEM} />,
      fixtureFetch(waypointPages(SYSTEM, waypoints), myShips),
    );

    const link = await screen.findByRole("link", { name: `${SYSTEM}-W1` });

    expect(link.getAttribute("href")).toBe(`/spacetraders/systems/${SYSTEM}/${SYSTEM}-W1`);

    const row = link.closest("tr");

    expect(row === null ? null : within(row).getByRole("cell", { name: "1" })).toBeTruthy();
  });
});

// The recorded fleet with the first ship holding 2 FOOD, docked at the HQ market (X1-DG43-A1).
const fleetWithFood: Fixture = [
  {
    method: "GET",
    path: "/my/ships?page=1&limit=20",
    status: 200,
    body: {
      data: [recordedShip("ship-with-food"), ...recordedShips().slice(1)],
      meta: { total: 2, page: 1, limit: 20 },
    },
  },
];

const HQ = recordedWaypoint();

// The first fleet fetch goes through; later ones (the refetch after a trade) never answer, so
// the fleet cache shows only what the mutation itself wrote.
function fleetOnce(inner: typeof fetch): typeof fetch {
  let served = false;

  const handler = (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    // Read without constructing a Request: that would consume a POST body before it is sent.
    const method = input instanceof Request ? input.method : (init?.method ?? "GET");
    const url = input instanceof Request ? input.url : String(input);

    if (method === "GET" && new URL(url).pathname.endsWith("/my/ships")) {
      if (served) {
        return new Promise<Response>(() => {});
      }

      served = true;
    }

    return inner(input, init);
  };

  return Object.assign(handler, { preconnect: () => undefined });
}

// Records the JSON body of each POST before passing the request on.
type PostSpy = { fetch: typeof fetch; bodies: Array<unknown> };

function postBodies(inner: typeof fetch): PostSpy {
  const bodies: Array<unknown> = [];

  const handler = async (
    input: Parameters<typeof fetch>[0],
    init?: RequestInit,
  ): Promise<Response> => {
    const request = new Request(input, init);

    if (request.method === "POST") {
      bodies.push(await request.clone().json());
    }

    return inner(request);
  };

  return { fetch: Object.assign(handler, { preconnect: () => undefined }), bodies };
}

// The recorded shipyard's waypoint: HQ's data under A2's symbol, a SHIPYARD and nothing else.
const shipyardWaypoint = {
  ...HQ,
  symbol: "X1-DG43-A2",
  traits: [{ symbol: "SHIPYARD" as const, name: "Shipyard", description: "Ships for sale." }],
};

describe("WaypointScreen", () => {
  it("market sell uses a docked ship and updates credits", async () => {
    saveAgent(defaultSessionStore(), agent);

    const client = renderSt(
      <WaypointScreen systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
      fleetOnce(
        fixtureFetch(
          waypointFixture(HQ),
          loadFixture("market"),
          loadFixture("my-agent"),
          fleetWithFood,
          loadFixture("ship-with-food"),
          loadFixture("sell"),
        ),
      ),
    );

    expect(await screen.findByText("175,000")).toBeTruthy();

    fireEvent.click(await screen.findByRole("button", { name: "Sell 2 FOOD" }));

    expect(await screen.findByText("179,262")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    const seller = client
      .getQueryData<Array<Ship>>(ALL_SHIPS_KEY)
      ?.find((ship) => ship.symbol === SHIP_SYMBOL);

    expect(seller?.cargo.units).toBe(0);
  });

  it("sell is clamped to the good's trade volume", async () => {
    saveAgent(defaultSessionStore(), agent);

    // 100 FOOD aboard; the market's FOOD trade volume is 81.
    const withFood = recordedShip("ship-with-food");

    const heavy: Ship = {
      ...withFood,
      cargo: {
        capacity: 120,
        units: 100,
        inventory: withFood.cargo.inventory.map((item) => Object.assign({}, item, { units: 100 })),
      },
    };

    const fleet: Fixture = [
      {
        method: "GET",
        path: "/my/ships?page=1&limit=20",
        status: 200,
        body: { data: [heavy], meta: { total: 1, page: 1, limit: 20 } },
      },
    ];

    const spy = postBodies(
      fixtureFetch(
        waypointFixture(HQ),
        loadFixture("market"),
        loadFixture("my-agent"),
        fleet,
        loadFixture("sell"),
      ),
    );

    renderSt(
      <WaypointScreen systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
      spy.fetch,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Sell 81 FOOD" }));

    await waitFor(() => {
      expect(spy.bodies).toEqual([{ symbol: "FOOD", units: 81 }]);
    });
  });

  it("shipyard panel only for SHIPYARD waypoints", async () => {
    saveAgent(defaultSessionStore(), agent);

    renderSt(
      <WaypointScreen systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
      fixtureFetch(
        waypointFixture(HQ),
        loadFixture("market"),
        loadFixture("my-agent"),
        fleetWithFood,
      ),
    );

    expect(await screen.findByRole("region", { name: "Market" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Shipyard" })).toBeNull();

    cleanup();

    renderSt(
      <WaypointScreen systemSymbol={HQ.systemSymbol} waypointSymbol={shipyardWaypoint.symbol} />,
      fixtureFetch(
        waypointFixture(shipyardWaypoint),
        loadFixture("shipyard"),
        loadFixture("my-agent"),
        fleetWithFood,
      ),
    );

    const shipyard = await screen.findByRole("region", { name: "Shipyard" });

    expect(await within(shipyard).findByText("SHIP_PROBE")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Market" })).toBeNull();
  });
});
