import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { getMyAgentQueryKey } from "@projects/spacetraders-api/query";
import type { GetMyAgentResponse, Ship } from "@projects/spacetraders-api/query";

import { ALL_SHIPS_KEY } from "../fleet/all-ships-query";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { postBodies } from "../test/post-bodies";
import { renderSt } from "../test/render-st";
import type { OnSearch } from "../test/render-st";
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
      expect(screen.getByRole("status").textContent).toBe("45 of 45");
    });

    // 20 rows a page.
    expect(tableSymbols()).toHaveLength(20);
    screen.getByText("Page 1 of 3");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("type chips filter the fetched waypoints on the client, with counts", async () => {
    saveAgent(defaultSessionStore(), agent);

    const moons = waypoints.filter((waypoint) => waypoint.type === "MOON");

    const spy = spyFetch(fixtureFetch(waypointPages(SYSTEM, waypoints), myShips));

    renderSt(<SystemScreen systemSymbol={SYSTEM} />, spy.fetch);

    const types = await screen.findByRole("group", { name: "Type" });

    within(types).getByRole("button", { name: "PLANET 30" });

    fireEvent.click(within(types).getByRole("button", { name: "MOON 15" }));

    await waitFor(() => {
      expect(tableSymbols()).toEqual(moons.map((moon) => moon.symbol));
    });

    expect(screen.getByRole("status").textContent).toBe("15 of 45");

    // The three pages, once: no request per filter.
    expect(spy.count("GET", `/systems/${SYSTEM}/waypoints`)).toBe(3);
  });

  it("a system URL with two types and a page renders that page of the filter", async () => {
    saveAgent(defaultSessionStore(), agent);

    renderSt(
      <SystemScreen systemSymbol={SYSTEM} />,
      fixtureFetch(waypointPages(SYSTEM, waypoints), myShips),
      { search: { "wp.type": "MOON,PLANET", "wp.page": 3 } },
    );

    await screen.findByText("Page 3 of 3");
    expect(tableSymbols()).toHaveLength(5);
    screen.getByRole("button", { name: "Remove Type: MOON" });
    screen.getByRole("button", { name: "Remove Type: PLANET" });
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

    await screen.findByText("175,000");

    fireEvent.click(await screen.findByRole("button", { name: "Sell 2 FOOD" }));

    await screen.findByText("179,262");
    expect(screen.queryByRole("alert")).toBeNull();

    const seller = client
      .getQueryData<Array<Ship>>(ALL_SHIPS_KEY)
      ?.find((ship) => ship.symbol === SHIP_SYMBOL);

    expect(seller?.cargo.units).toBe(0);
  });

  it("market goods filter by supply and trade type chips, kept under goods.* in the URL", async () => {
    saveAgent(defaultSessionStore(), agent);

    const onSearch = vi.fn<OnSearch>();

    renderSt(
      <WaypointScreen systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
      fixtureFetch(waypointFixture(HQ), loadFixture("market"), loadFixture("my-agent"), myShips),
      { onSearch },
    );

    const supply = await screen.findByRole("group", { name: "Supply" });

    fireEvent.click(within(supply).getByRole("button", { name: "SCARCE 4" }));

    const trade = screen.getByRole("group", { name: "Trade type" });

    within(trade).getByRole("button", { name: "Import 4" });
    within(trade).getByRole("button", { name: "Exchange 0" });
    expect(screen.getByRole("status").textContent).toBe("4 of 7");
    expect(onSearch).toHaveBeenLastCalledWith({ "goods.supply": "SCARCE" }, { replace: false });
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

    await screen.findByRole("region", { name: "Market" });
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

    await within(shipyard).findByText("SHIP_PROBE");
    expect(screen.queryByRole("region", { name: "Market" })).toBeNull();
  });
});

// Answers the first `failure` request (its method and path) with it, then defers to `inner`.
function failOnce(failure: Fixture, inner: typeof fetch): typeof fetch {
  const [first] = failure;
  let failed = false;

  const handler = (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const method = input instanceof Request ? input.method : (init?.method ?? "GET");
    const url = input instanceof Request ? input.url : String(input);

    if (!failed && method === first?.method && new URL(url).pathname === `/v2${first.path}`) {
      failed = true;

      return fixtureFetch(failure)(input, init);
    }

    return inner(input, init);
  };

  return Object.assign(handler, { preconnect: () => undefined });
}

function goodRow(name: string): HTMLElement {
  const row = screen.getByRole("button", { name }).closest("tr");

  if (row === null) {
    throw new Error(`No row holds ${name}`);
  }

  return row;
}

// The recorded agent (`my-agent` fixture) with other credits.
function agentWith(credits: number) {
  return {
    accountId: "<scrubbed>",
    symbol: "PRJ-FX-XDKL258",
    headquarters: "X1-DG43-A1",
    credits,
    startingFaction: "COSMIC",
    shipCount: 2,
  };
}

// Agent credits after buying 38 FOOD at the recorded purchase price (175,000 - 38 x 4,442).
const BOUGHT_CREDITS = 6204;

const purchase: Fixture = [
  {
    method: "POST",
    path: `/my/ships/${SHIP_SYMBOL}/purchase`,
    status: 201,
    body: {
      data: {
        agent: agentWith(BOUGHT_CREDITS),
        cargo: {
          capacity: 40,
          units: 40,
          inventory: [{ symbol: "FOOD", name: "Food", description: "Food.", units: 40 }],
        },
        transaction: {
          waypointSymbol: HQ.symbol,
          shipSymbol: SHIP_SYMBOL,
          tradeSymbol: "FOOD",
          type: "PURCHASE",
          units: 38,
          pricePerUnit: 4442,
          totalPrice: 168_796,
          timestamp: "2026-12-07T18:00:00.000Z",
        },
      },
    },
  },
];

describe("MarketPanel trades", () => {
  it("a failed Sell shows its message in that good's row, cleared by its next success", async () => {
    saveAgent(defaultSessionStore(), agent);

    renderSt(
      <WaypointScreen systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
      failOnce(
        loadFixture("error-not-docked"),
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
      ),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Sell 2 FOOD" }));

    const message = "Ship action failed. Ship is not currently docked at X1-DG43-A1.";

    expect(await within(goodRow("Sell 2 FOOD")).findByRole("alert")).toHaveProperty(
      "textContent",
      message,
    );

    expect(screen.getAllByRole("alert")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Sell 2 FOOD" }));

    await screen.findByText("179,262", {}, { timeout: 5000 });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a failure belongs to its ship: picking another ship hides it", async () => {
    saveAgent(defaultSessionStore(), agent);

    // Two ships docked at HQ, each holding 2 FOOD.
    const shipA = recordedShip("ship-with-food");
    const shipB: Ship = { ...shipA, symbol: `${SHIP_SYMBOL}-B` };

    const twoDocked: Fixture = [
      {
        method: "GET",
        path: "/my/ships?page=1&limit=20",
        status: 200,
        body: { data: [shipA, shipB], meta: { total: 2, page: 1, limit: 20 } },
      },
    ];

    renderSt(
      <WaypointScreen systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
      failOnce(
        loadFixture("error-not-docked"),
        fixtureFetch(
          waypointFixture(HQ),
          loadFixture("market"),
          loadFixture("my-agent"),
          twoDocked,
        ),
      ),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Sell 2 FOOD" }));

    await within(goodRow("Sell 2 FOOD")).findByRole("alert");

    fireEvent.click(screen.getByRole("combobox", { name: "Trading ship" }));
    fireEvent.click(await screen.findByRole("option", { name: shipB.symbol }));

    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
    });

    screen.getByRole("button", { name: "Sell 2 FOOD" });
  });

  it("Buy writes the ship's cargo and the agent's credits, and refetches the market", async () => {
    saveAgent(defaultSessionStore(), agent);

    const spy = spyFetch(
      fleetOnce(
        fixtureFetch(
          waypointFixture(HQ),
          loadFixture("market"),
          loadFixture("my-agent"),
          fleetWithFood,
          loadFixture("ship-with-food"),
          purchase,
        ),
      ),
    );

    const client = renderSt(
      <WaypointScreen systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
      spy.fetch,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Buy 38 FOOD" }));

    await screen.findByText("6,204", {}, { timeout: 5000 });

    const buyer = client
      .getQueryData<Array<Ship>>(ALL_SHIPS_KEY)
      ?.find((ship) => ship.symbol === SHIP_SYMBOL);

    expect(buyer?.cargo.units).toBe(40);

    await waitFor(() => {
      expect(spy.count("GET", `/systems/${HQ.systemSymbol}/waypoints/${HQ.symbol}/market`)).toBe(2);
    });
  });
});

const SHIPYARD_PATH = `/systems/${shipyardWaypoint.systemSymbol}/waypoints/${shipyardWaypoint.symbol}/shipyard`;

// A probe offer as the API lists it, its parts taken from the recorded ship.
function probeForSale() {
  const { frame, reactor, engine, modules, mounts, crew } = recordedShip("ship");

  return {
    type: "SHIP_PROBE",
    name: "Probe",
    description: "A small, unmanned ship.",
    supply: "MODERATE",
    purchasePrice: 25_000,
    frame,
    reactor,
    engine,
    modules,
    mounts,
    crew: { required: crew.required, capacity: crew.capacity },
  };
}

// The recorded shipyard with a probe for sale (prices show while one of your ships is there).
const shipyardWithPrices: Fixture = [
  {
    method: "GET",
    path: SHIPYARD_PATH,
    status: 200,
    body: {
      data: {
        symbol: shipyardWaypoint.symbol,
        shipTypes: [{ type: "SHIP_PROBE" }],
        ships: [probeForSale()],
        modificationsFee: 100,
      },
    },
  },
];

const shipPurchase: Fixture = [
  {
    method: "POST",
    path: "/my/ships",
    status: 201,
    body: {
      data: {
        agent: agentWith(150_000),
        ship: recordedShip("ship"),
        transaction: {
          waypointSymbol: shipyardWaypoint.symbol,
          shipSymbol: recordedShip("ship").symbol,
          shipType: "SHIP_PROBE",
          price: 25_000,
          agentSymbol: "PRJ-FX-XDKL258",
          timestamp: "2026-12-06T12:00:00.000Z",
        },
      },
    },
  },
];

describe("ShipyardPanel", () => {
  it("Buy writes the agent and refetches the fleet and the shipyard", async () => {
    saveAgent(defaultSessionStore(), agent);

    const spy = spyFetch(
      fixtureFetch(
        waypointFixture(shipyardWaypoint),
        shipyardWithPrices,
        loadFixture("my-agent"),
        fleetWithFood,
        shipPurchase,
      ),
    );

    const client = renderSt(
      <WaypointScreen systemSymbol={HQ.systemSymbol} waypointSymbol={shipyardWaypoint.symbol} />,
      spy.fetch,
    );

    client.setQueryData(ALL_SHIPS_KEY, recordedShips());

    fireEvent.click(await screen.findByRole("button", { name: "Buy SHIP_PROBE" }));

    await waitFor(() => {
      expect(client.getQueryData<GetMyAgentResponse>(getMyAgentQueryKey())?.data.credits).toBe(
        150_000,
      );
    });

    expect(client.getQueryState(ALL_SHIPS_KEY)?.isInvalidated).toBe(true);

    await waitFor(() => {
      expect(spy.count("GET", SHIPYARD_PATH)).toBe(2);
    });
  });
});
