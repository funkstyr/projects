import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import type { OnSearch } from "../test/render-st";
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

it("fleet filters by a status chip, with counts and the result count", async () => {
  saveAgent(defaultSessionStore(), agent);

  const onSearch = vi.fn<OnSearch>();

  renderSt(<FleetScreen />, fixtureFetch(myShips), { onSearch });

  await screen.findByText("PRJ-FX-XDKL258-2");

  const status = screen.getByRole("group", { name: "Status" });
  const inOrbit = within(status).getByRole("button", { name: "In orbit 1" });

  expect(within(status).getByRole("button", { name: "Docked 1" })).toBeTruthy();

  fireEvent.click(inOrbit);

  await waitFor(() => {
    expect(shipSymbols()).toEqual(["PRJ-FX-XDKL258-2"]);
  });

  expect(screen.getByRole("status").textContent).toBe("1 of 2");
  expect(onSearch).toHaveBeenLastCalledWith({ "fleet.status": "IN_ORBIT" }, { replace: false });
});

it("fleet filters by capability: the ships that can extract, kept in the URL", async () => {
  saveAgent(defaultSessionStore(), agent);

  const onSearch = vi.fn<OnSearch>();

  renderSt(<FleetScreen />, fixtureFetch(myShips), { onSearch });

  await screen.findByText("PRJ-FX-XDKL258-2");

  const capability = screen.getByRole("group", { name: "Capability" });

  expect(within(capability).getByRole("button", { name: "Survey 1" })).toBeTruthy();
  expect(within(capability).getByRole("button", { name: "Siphon 1" })).toBeTruthy();

  fireEvent.click(within(capability).getByRole("button", { name: "Extract 1" }));

  await waitFor(() => {
    expect(shipSymbols()).toEqual(["PRJ-FX-XDKL258-1"]);
  });
  expect(onSearch).toHaveBeenLastCalledWith({ "fleet.capability": "extract" }, { replace: false });
});

it("a fleet URL with a role filter renders filtered", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<FleetScreen />, fixtureFetch(myShips), { search: { "fleet.role": "SATELLITE" } });

  await screen.findByText("PRJ-FX-XDKL258-2");

  expect(shipSymbols()).toEqual(["PRJ-FX-XDKL258-2"]);
  expect(screen.getByRole("button", { name: "Remove Role: SATELLITE" })).toBeTruthy();
});

it("the fleet search matches a ship's role", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<FleetScreen />, fixtureFetch(myShips), { search: { "fleet.q": "satellite" } });

  await screen.findByText("PRJ-FX-XDKL258-2");

  expect(screen.getByRole("searchbox", { name: "Search ships" })).toHaveProperty(
    "value",
    "satellite",
  );
  expect(shipSymbols()).toEqual(["PRJ-FX-XDKL258-2"]);
});

it("ship row links to /spacetraders/fleet/<symbol>", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<FleetScreen />, fixtureFetch(myShips));

  const link = await screen.findByRole("link", { name: "PRJ-FX-XDKL258-1" });

  expect(link.getAttribute("href")).toBe("/spacetraders/fleet/PRJ-FX-XDKL258-1");
});
