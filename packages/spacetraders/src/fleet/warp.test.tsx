import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";

import type { Ship } from "@projects/spacetraders-api/query";

import { defaultKnownSystems, knowSystems } from "../galaxy/known-systems";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { postBodies } from "../test/post-bodies";
import { renderSt } from "../test/render-st";
import {
  recordedShip,
  SHIP_PATH,
  SHIP_SYMBOL,
  shipFixture,
  withModule,
  withStatus,
} from "../test/ship-fixtures";
import { SURVEY_AGENT } from "../test/survey-fixtures";
import { ShipScreen } from "./ship-screen";

beforeEach(() => {
  saveAgent(defaultSessionStore(), SURVEY_AGENT);
  knowSystems(defaultKnownSystems(), SURVEY_AGENT.resetDate, ["X1-KV7", "X1-QZ2"], "gate");
});

// The recorded ship in orbit at HQ with a warp drive and `fuel` in a tank that holds it.
function warpShip(fuel: number): Ship {
  const ship = withModule(withStatus(recordedShip(), "IN_ORBIT"), "MODULE_WARP_DRIVE_I");

  return {
    ...ship,
    fuel: { ...ship.fuel, current: fuel, capacity: Math.max(fuel, ship.fuel.capacity) },
  };
}

// The ship, its system's waypoints, the three systems (X1-KV7's waypoints as the first page the
// picker asks for) and the warp.
function warpFetch(ship: Ship, ...more: Array<Fixture>) {
  const systems = loadFixture("systems");
  const kv7 = systems.find(({ path }) => path === "/systems/X1-KV7/waypoints");
  const firstPage = kv7 === undefined ? [] : [{ ...kv7, path: `${kv7.path}?page=1&limit=20` }];

  return fixtureFetch(
    shipFixture(ship),
    loadFixture("system-waypoints"),
    [...systems, ...firstPage],
    loadFixture("warp"),
    ...more,
  );
}

async function openWarpTo(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole("button", { name: "Navigate" }));

  const dialog = await screen.findByRole("dialog");

  fireEvent.click(await within(dialog).findByRole("combobox", { name: "Warp to" }));

  return dialog;
}

it("offers a warp to each other known system, with its estimated fuel and time", async () => {
  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, warpFetch(warpShip(600)));

  await openWarpTo();

  const options = await screen.findAllByRole("option", { name: /^X1-(KV7|QZ2) ·/ });

  expect(options.map((option) => option.textContent)).toEqual([
    "X1-KV7 · ~500 fuel · ~11m 49s (est.)",
    "X1-QZ2 · ~508 fuel · ~12m 1s (est.)",
  ]);
});

it("disables a system out of fuel range with Not enough fuel", async () => {
  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, warpFetch(warpShip(505)));

  await openWarpTo();

  const qz2 = await screen.findByRole("option", { name: /^X1-QZ2/ });

  expect(qz2.textContent).toBe("X1-QZ2 · Not enough fuel (~508)");
  expect(qz2.getAttribute("aria-disabled")).toBe("true");
});

it("warps to the chosen waypoint, and the ship shows the flight and its fuel", async () => {
  // The warp fixture's departure: its arrival, 11m 49s later, is still ahead.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-07T18:00:00Z") });
  onTestFinished(() => {
    vi.useRealTimers();
  });

  const spy = postBodies(warpFetch(warpShip(600)));

  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, spy.fetch);

  const dialog = await openWarpTo();

  fireEvent.click(await screen.findByRole("option", { name: /^X1-KV7 ·/ }));

  // The system picker's list closes before the waypoint picker opens.
  await waitFor(() => {
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  fireEvent.click(await within(dialog).findByRole("combobox", { name: "Arrive at" }));
  fireEvent.click(await screen.findByRole("option", { name: /^X1-KV7-A1/ }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Warp" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  expect(spy.bodies).toEqual([{ waypointSymbol: "X1-KV7-A1" }]);
  await screen.findByRole("link", { name: "X1-KV7-A1" });
  // The response's fuel: 500 burned.
  await waitFor(() => {
    expect(screen.getByRole("meter", { name: "Fuel" }).getAttribute("aria-valuenow")).toBe("100");
  });
});

it("offers no warp to a ship without a warp drive", async () => {
  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    warpFetch(withStatus(recordedShip(), "IN_ORBIT")),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Navigate" }));

  const dialog = await screen.findByRole("dialog");

  expect(within(dialog).queryByRole("combobox", { name: "Warp to" })).toBeNull();
});

it("disables Warp with Not enough fuel when a flight-mode change puts the chosen system out of range", async () => {
  const ship = warpShip(600);

  const burn: Fixture = [
    {
      method: "PATCH",
      path: `${SHIP_PATH}/nav`,
      status: 200,
      body: { data: { nav: { ...ship.nav, flightMode: "BURN" }, fuel: ship.fuel, events: [] } },
    },
  ];

  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, warpFetch(ship, burn));

  const dialog = await openWarpTo();

  fireEvent.click(await screen.findByRole("option", { name: /^X1-KV7 ·/ }));

  await waitFor(() => {
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  fireEvent.click(await within(dialog).findByRole("combobox", { name: "Arrive at" }));
  fireEvent.click(await screen.findByRole("option", { name: /^X1-KV7-A1/ }));

  await waitFor(() => {
    expect(within(dialog).getByRole("button", { name: "Warp" })).toHaveProperty("disabled", false);
  });

  // BURN doubles the fuel: 1000 for X1-KV7, more than the 600 tank.
  fireEvent.click(within(dialog).getByRole("combobox", { name: "Flight mode" }));
  fireEvent.click(await screen.findByRole("option", { name: "Burn" }));

  await waitFor(() => {
    expect(within(dialog).getByRole("button", { name: "Warp" })).toHaveProperty("disabled", true);
  });

  const warp = within(dialog).getByRole("button", { name: "Warp" });

  expect(within(dialog).getByText("Not enough fuel").id).toBe(
    warp.getAttribute("aria-describedby"),
  );
});

it("says there's nothing to warp to when the ship's system is the only one known", async () => {
  defaultKnownSystems().systems.delete(["X1-KV7", "X1-QZ2"]);

  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, warpFetch(warpShip(600)));

  fireEvent.click(await screen.findByRole("button", { name: "Navigate" }));

  const dialog = await screen.findByRole("dialog");

  await waitFor(() => {
    expect(within(dialog).getByRole("combobox", { name: "Warp to" }).textContent).toBe(
      "No known systems",
    );
  });
});
