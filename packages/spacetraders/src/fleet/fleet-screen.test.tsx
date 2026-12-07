import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, it } from "vitest";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { recordedShips, withStatus } from "../test/ship-fixtures";
import { FleetScreen } from "./fleet-screen";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

// The recorded fleet, both ships docked; the satellite is put in orbit so status filters differ.
const ships = recordedShips().map((ship) =>
  ship.registration.role === "SATELLITE" ? withStatus(ship, "IN_ORBIT") : ship,
);

// Two pages of one ship each, as the fleet asks for them (limit 20, pages from 1).
const myShips: Fixture = ships.map((ship, index) => ({
  method: "GET",
  path: `/my/ships?page=${index + 1}&limit=20`,
  status: 200,
  body: { data: [ship], meta: { total: ships.length, page: index + 1, limit: 20 } },
}));

function shipSymbols(): Array<string> {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent ?? "");
}

it("lists every page of ships", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<FleetScreen />, fixtureFetch(myShips));

  expect(await screen.findByText("PRJ-FX-XDKL258-2")).toBeTruthy();
  expect(shipSymbols()).toEqual(["PRJ-FX-XDKL258-1", "PRJ-FX-XDKL258-2"]);
  expect(screen.getByText("400/400")).toBeTruthy();
  expect(screen.getAllByText("0/40")).toHaveLength(1);
});

it("fleet filters by status", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<FleetScreen />, fixtureFetch(myShips));

  await screen.findByText("PRJ-FX-XDKL258-2");

  fireEvent.click(screen.getByRole("combobox", { name: "Status" }));
  fireEvent.click(screen.getByRole("option", { name: "In orbit" }));

  await waitFor(() => {
    expect(shipSymbols()).toEqual(["PRJ-FX-XDKL258-2"]);
  });
});

it("ship row links to /spacetraders/fleet/<symbol>", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<FleetScreen />, fixtureFetch(myShips));

  const link = await screen.findByRole("link", { name: "PRJ-FX-XDKL258-1" });

  expect(link.getAttribute("href")).toBe("/spacetraders/fleet/PRJ-FX-XDKL258-1");
});
