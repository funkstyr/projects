import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getMyShipQueryKey } from "@projects/spacetraders-api/query";
import type { ShipNav } from "@projects/spacetraders-api/query";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { postBodies } from "../test/post-bodies";
import { renderSt } from "../test/render-st";
import {
  atAsteroid,
  SHIP_PATH,
  SHIP_SYMBOL,
  recordedShip,
  recordedShips,
  shipFixture,
  withStatus,
} from "../test/ship-fixtures";
import { spyFetch } from "../test/spy-fetch";
import { ShipScreen } from "./ship-screen";

const shipKey = getMyShipQueryKey({ path: { shipSymbol: SHIP_SYMBOL } });

function isNavigateBody(body: unknown): body is { data: { nav: ShipNav } } {
  return (
    body instanceof Object && "data" in body && body.data instanceof Object && "nav" in body.data
  );
}

// The reason a ship action button is described by (Survey and Extract can share a reason).
function reasonOf(button: HTMLElement): string | null | undefined {
  return document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent;
}

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

it("shows nav status, fuel and cargo meters, and the cargo hold", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, fixtureFetch(loadFixture("ship-with-food")));

  expect(await screen.findByText("Docked")).toBeTruthy();

  const fuel = screen.getByRole("meter", { name: "Fuel" });

  expect(fuel.getAttribute("aria-valuenow")).toBe("400");
  expect(screen.getByRole("meter", { name: "Cargo" }).getAttribute("aria-valuenow")).toBe("2");
  expect(screen.getByRole("cell", { name: "FOOD" })).toBeTruthy();

  const waypoint = screen.getByRole("link", { name: "X1-DG43-A1" });

  expect(waypoint.getAttribute("href")).toBe("/spacetraders/systems/X1-DG43/X1-DG43-A1");
});

it("a cached in-transit ship past its arrival shows Arrived and refetches once", async () => {
  saveAgent(defaultSessionStore(), agent);

  const ship = recordedShip();
  const landed = withStatus(ship, "IN_ORBIT");

  const transit = {
    ...ship,
    nav: {
      ...ship.nav,
      status: "IN_TRANSIT" as const,
      route: { ...ship.nav.route, arrival: "2020-01-01T00:00:00Z" },
    },
  };

  const first = fixtureFetch(shipFixture(transit));
  const later = fixtureFetch(shipFixture(landed));

  // The refetch is held until the test lets it through, to see the screen in between.
  const { promise: gate, resolve: openGate } = Promise.withResolvers<void>();

  const spy = spyFetch(
    Object.assign(
      async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        if (spy.count("GET", SHIP_PATH) <= 1) {
          return first(input, init);
        }

        await gate;

        return later(input, init);
      },
      { preconnect: () => undefined },
    ),
  );

  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, spy.fetch);

  expect(await screen.findByText("Arrived")).toBeTruthy();
  expect(screen.queryByText(/Arrives in/)).toBeNull();
  expect(
    within(screen.getByRole("region", { name: "Navigation" })).getByText("In transit"),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Dock" }).hasAttribute("disabled")).toBe(true);

  await waitFor(() => {
    expect(spy.count("GET", SHIP_PATH)).toBe(2);
  });

  openGate();

  expect(await screen.findByText("In orbit")).toBeTruthy();
  expect(screen.queryByText("Arrived")).toBeNull();

  await new Promise((resolve) => {
    setTimeout(resolve, 50);
  });

  expect(spy.count("GET", SHIP_PATH)).toBe(2);
});

it("an action's error clears once another action succeeds", async () => {
  saveAgent(defaultSessionStore(), agent);

  const orbitFails = [
    {
      method: "POST",
      path: `${SHIP_PATH}/orbit`,
      status: 400,
      body: { error: { code: 4000, message: "Orbit refused." } },
    },
  ];

  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(loadFixture("ship"), orbitFails, loadFixture("refuel")),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Orbit" }));

  expect(await screen.findByText("Orbit refused.")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Refuel" }));

  await waitFor(() => {
    expect(screen.queryByText("Orbit refused.")).toBeNull();
  });

  expect(screen.getByText("313/400")).toBeTruthy();
});

describe("ship actions", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("a server still in transit after arrival is asked once more, then no more", async () => {
    saveAgent(defaultSessionStore(), agent);

    const ship = recordedShip();

    // Arrived by the client's clock; the server's (behind it) still says in transit.
    const transit = {
      ...ship,
      nav: {
        ...ship.nav,
        status: "IN_TRANSIT" as const,
        route: { ...ship.nav.route, arrival: new Date(Date.now() - 1000).toISOString() },
      },
    };

    const answers = [transit, transit, withStatus(ship, "IN_ORBIT"), withStatus(ship, "DOCKED")];

    const spy = spyFetch(
      Object.assign(
        (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
          const served = answers[Math.min(spy.count("GET", SHIP_PATH), answers.length) - 1];

          return fixtureFetch(shipFixture(served ?? transit))(input, init);
        },
        { preconnect: () => undefined },
      ),
    );

    renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, spy.fetch);

    await waitFor(() => {
      expect(spy.count("GET", SHIP_PATH)).toBe(2);
    });

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(await screen.findByText("In orbit")).toBeTruthy();
    expect(spy.count("GET", SHIP_PATH)).toBe(3);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(spy.count("GET", SHIP_PATH)).toBe(3);
  });

  it("asks once more at most when the server stays in transit", async () => {
    saveAgent(defaultSessionStore(), agent);

    const ship = recordedShip();

    const transit = {
      ...ship,
      nav: {
        ...ship.nav,
        status: "IN_TRANSIT" as const,
        route: { ...ship.nav.route, arrival: new Date(Date.now() - 1000).toISOString() },
      },
    };

    const spy = spyFetch(fixtureFetch(shipFixture(transit)));

    renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, spy.fetch);

    await waitFor(() => {
      expect(spy.count("GET", SHIP_PATH)).toBe(2);
    });

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    await waitFor(() => {
      expect(spy.count("GET", SHIP_PATH)).toBe(3);
    });

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });

    expect(spy.count("GET", SHIP_PATH)).toBe(3);
  });

  it("navigate shows arrival countdown and refetches once on arrival", async () => {
    vi.setSystemTime(Date.parse("2026-12-07T17:54:30Z"));
    saveAgent(defaultSessionStore(), agent);

    const navigate = loadFixture("navigate");
    const sent = navigate[0]?.body;

    if (!isNavigateBody(sent)) {
      throw new Error("navigate fixture holds no nav");
    }

    const inOrbit = withStatus(recordedShip(), "IN_ORBIT");
    const recorded = [shipFixture(inOrbit), navigate, loadFixture("system-waypoints")];

    const departed = fixtureFetch(...recorded);

    // Once the navigate POST is sent, GET ship answers with the ship at its destination.
    const arrived = fixtureFetch(
      ...recorded,
      shipFixture({ ...inOrbit, nav: { ...sent.data.nav, status: "IN_ORBIT" } }),
    );

    const spy = spyFetch(
      Object.assign(
        (input: Parameters<typeof fetch>[0], init?: RequestInit) =>
          spy.count("POST", `${SHIP_PATH}/navigate`) > 0
            ? arrived(input, init)
            : departed(input, init),
        { preconnect: () => undefined },
      ),
    );

    renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, spy.fetch);

    fireEvent.click(await screen.findByRole("button", { name: "Navigate" }));
    fireEvent.click(await screen.findByRole("combobox", { name: "Destination" }));
    fireEvent.click(await screen.findByRole("option", { name: /X1-DG43-BE5F/ }));
    fireEvent.click(screen.getByRole("button", { name: "Go" }));

    expect(await screen.findByText(/^Arrives in \d+s$/)).toBeTruthy();
    expect(
      within(screen.getByRole("region", { name: "Navigation" })).getByText("In transit"),
    ).toBeTruthy();
    expect(spy.count("GET", SHIP_PATH)).toBe(1);

    act(() => {
      vi.advanceTimersByTime(45_000);
    });

    expect(await screen.findByText("In orbit")).toBeTruthy();
    expect(screen.queryByText(/Arrives in/)).toBeNull();

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(spy.count("GET", SHIP_PATH)).toBe(2);
  });

  it("extract disables the button until cooldown ends", async () => {
    vi.setSystemTime(Date.parse("2026-12-07T17:55:14Z"));
    saveAgent(defaultSessionStore(), agent);

    const inOrbit = atAsteroid(recordedShip());

    renderSt(
      <ShipScreen shipSymbol={SHIP_SYMBOL} />,
      fixtureFetch(shipFixture(inOrbit), loadFixture("extract")),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Extract" }));

    const cooling = await screen.findByRole("button", { name: "Extract (1m 20s)" });

    expect(cooling.hasAttribute("disabled")).toBe(true);
    expect(reasonOf(cooling)).toBe("Cooling down");
    expect(screen.getByRole("cell", { name: "COPPER_ORE" })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(80_000);
    });

    const ready = await screen.findByRole("button", { name: "Extract" });

    expect(ready.hasAttribute("disabled")).toBe(false);
  });

  it("a ship without a mining laser has no Extract", async () => {
    saveAgent(defaultSessionStore(), agent);

    const satellite = recordedShips()[1];

    if (satellite === undefined) {
      throw new Error("the recorded fleet has no second ship");
    }

    renderSt(
      <ShipScreen shipSymbol={satellite.symbol} />,
      fixtureFetch(shipFixture(withStatus(satellite, "IN_ORBIT"))),
    );

    expect(await screen.findByRole("button", { name: "Dock" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Extract/ })).toBeNull();
  });

  it("Extract is disabled with its reason: docked, or in orbit away from an asteroid", async () => {
    saveAgent(defaultSessionStore(), agent);

    renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, fixtureFetch(shipFixture(recordedShip())));

    const docked = await screen.findByRole("button", { name: "Extract" });

    expect(docked.hasAttribute("disabled")).toBe(true);
    expect(reasonOf(docked)).toBe("Not in orbit");
  });

  it("Extract in orbit at a planet says it isn't at an asteroid", async () => {
    saveAgent(defaultSessionStore(), agent);

    renderSt(
      <ShipScreen shipSymbol={SHIP_SYMBOL} />,
      fixtureFetch(shipFixture(withStatus(recordedShip(), "IN_ORBIT"))),
    );

    const extract = await screen.findByRole("button", { name: "Extract" });

    expect(extract.hasAttribute("disabled")).toBe(true);
    expect(reasonOf(extract)).toBe("Not at an asteroid");
  });

  it("sell while in orbit shows 'Ship is not docked'-style message and ship unchanged", async () => {
    saveAgent(defaultSessionStore(), agent);

    // The cached ship still reads docked; the server says otherwise.
    const client = renderSt(
      <ShipScreen shipSymbol={SHIP_SYMBOL} />,
      fixtureFetch(
        loadFixture("ship-with-food"),
        loadFixture("market"),
        loadFixture("error-not-docked"),
      ),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Sell 2 FOOD" }));

    expect(await screen.findByText(/Ship is not currently docked/)).toBeTruthy();
    expect(client.getQueryData(shipKey)).toMatchObject({
      data: { cargo: { units: 2 }, nav: { status: "DOCKED" } },
    });
    expect(screen.getByRole("cell", { name: "FOOD" })).toBeTruthy();
  });
});

// The recorded ship holding `units` of one good.
function holding(symbol: string, units: number): Fixture {
  const ship = recordedShip("ship-with-food");

  const loaded = {
    ...ship,
    cargo: {
      ...ship.cargo,
      units,
      inventory: ship.cargo.inventory.map((item) => Object.assign({}, item, { symbol, units })),
    },
  };

  return shipFixture(loaded);
}

describe("cargo sell", () => {
  it("sells at most the market's trade volume", async () => {
    saveAgent(defaultSessionStore(), agent);

    const spy = postBodies(
      fixtureFetch(holding("FOOD", 100), loadFixture("market"), loadFixture("sell")),
    );

    renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, spy.fetch);

    fireEvent.click(await screen.findByRole("button", { name: "Sell 81 FOOD" }));

    await waitFor(() => {
      expect(spy.bodies).toEqual([{ symbol: "FOOD", units: 81 }]);
    });
  });

  it("a good the market doesn't trade can't be sold, and says why", async () => {
    saveAgent(defaultSessionStore(), agent);

    renderSt(
      <ShipScreen shipSymbol={SHIP_SYMBOL} />,
      fixtureFetch(holding("IRON_ORE", 5), loadFixture("market")),
    );

    expect(await screen.findByText("Not traded here")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sell IRON_ORE" }).hasAttribute("disabled")).toBe(
      true,
    );
  });

  const MARKET_PATH = "/systems/X1-DG43/waypoints/X1-DG43-A1/market";

  function marketFails(status: number, message: string): Fixture {
    return [
      { method: "GET", path: MARKET_PATH, status, body: { error: { code: status, message } } },
    ];
  }

  it("no market at the waypoint disables Sell, asking once", async () => {
    saveAgent(defaultSessionStore(), agent);

    const spy = spyFetch(fixtureFetch(holding("FOOD", 2), marketFails(404, "Market not found.")));

    // The host's default retries: a 404 is an answer, not a failure to retry.
    renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, spy.fetch, { retry: 3, retryDelay: 0 });

    expect(await screen.findByText("No market here")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sell FOOD" }).hasAttribute("disabled")).toBe(true);
    expect(spy.count("GET", MARKET_PATH)).toBe(1);
  });

  it("a market that fails to load says it is unavailable", async () => {
    saveAgent(defaultSessionStore(), agent);

    renderSt(
      <ShipScreen shipSymbol={SHIP_SYMBOL} />,
      fixtureFetch(holding("FOOD", 2), marketFails(500, "Internal error.")),
      { retryDelay: 0 },
    );

    expect(await screen.findByText("Market unavailable")).toBeTruthy();
    expect(screen.queryByText("No market here")).toBeNull();
    expect(screen.getByRole("button", { name: "Sell FOOD" }).hasAttribute("disabled")).toBe(true);
  });
});
