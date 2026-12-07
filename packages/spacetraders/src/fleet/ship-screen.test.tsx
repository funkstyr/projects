import { screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { SHIP_SYMBOL } from "../test/ship-fixtures";
import { ShipScreen } from "./ship-screen";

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
