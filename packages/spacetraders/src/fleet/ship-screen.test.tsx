import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getMyShipQueryKey } from "@projects/spacetraders-api/query";
import type { ShipNav } from "@projects/spacetraders-api/query";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import {
  SHIP_PATH,
  SHIP_SYMBOL,
  recordedShip,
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

describe("ship actions", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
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
    expect(screen.getByText("In transit")).toBeTruthy();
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

    const inOrbit = withStatus(recordedShip(), "IN_ORBIT");

    renderSt(
      <ShipScreen shipSymbol={SHIP_SYMBOL} />,
      fixtureFetch(shipFixture(inOrbit), loadFixture("extract")),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Extract" }));

    const cooling = await screen.findByRole("button", { name: "Extract (1m 20s)" });

    expect(cooling.hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("cell", { name: "COPPER_ORE" })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(80_000);
    });

    const ready = await screen.findByRole("button", { name: "Extract" });

    expect(ready.hasAttribute("disabled")).toBe(false);
  });

  it("sell while in orbit shows 'Ship is not docked'-style message and ship unchanged", async () => {
    saveAgent(defaultSessionStore(), agent);

    // The cached ship still reads docked; the server says otherwise.
    const client = renderSt(
      <ShipScreen shipSymbol={SHIP_SYMBOL} />,
      fixtureFetch(loadFixture("ship-with-food"), loadFixture("error-not-docked")),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Sell FOOD" }));

    expect(await screen.findByText(/Ship is not currently docked/)).toBeTruthy();
    expect(client.getQueryData(shipKey)).toMatchObject({
      data: { cargo: { units: 2 }, nav: { status: "DOCKED" } },
    });
    expect(screen.getByRole("cell", { name: "FOOD" })).toBeTruthy();
  });
});
