import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import type { Ship } from "@projects/spacetraders-api/query";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import {
  recordedShip,
  SHIP_PATH,
  SHIP_SYMBOL,
  shipFixture,
  withStatus,
} from "../test/ship-fixtures";
import { SURVEY_AGENT } from "../test/survey-fixtures";
import { ShipScreen } from "./ship-screen";

const ASTEROID = "X1-DG43-BE5F";

beforeEach(() => {
  saveAgent(defaultSessionStore(), SURVEY_AGENT);
});

// The recorded ship in orbit at HQ (X1-DG43-A1), holding `fuel`.
function inOrbitWith(fuel: number): Ship {
  const ship = withStatus(recordedShip(), "IN_ORBIT");

  return { ...ship, fuel: { ...ship.fuel, current: fuel } };
}

function shipFetch(ship: Ship) {
  return fixtureFetch(shipFixture(ship), loadFixture("waypoint"), loadFixture("system-waypoints"), [
    {
      method: "PATCH",
      path: `${SHIP_PATH}/nav`,
      status: 200,
      body: { data: { nav: { ...ship.nav, flightMode: "BURN" }, fuel: ship.fuel, events: [] } },
    },
  ]);
}

async function openDestinations(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole("button", { name: "Navigate" }));
  fireEvent.click(await screen.findByRole("combobox", { name: "Destination" }));

  return screen.findByRole("option", { name: new RegExp(ASTEROID) });
}

it("each destination shows its estimated fuel and time in the ship's flight mode", async () => {
  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, shipFetch(inOrbitWith(400)));

  const asteroid = await openDestinations();

  // The recorded flight there: 44 fuel, 46 s in CRUISE at engine speed 36.
  expect(asteroid.textContent).toBe(`${ASTEROID} (ENGINEERED_ASTEROID) · ~44 fuel · ~46s (est.)`);
  expect(asteroid.getAttribute("aria-disabled")).not.toBe("true");
});

it("changing the flight mode in the dialog updates the estimates", async () => {
  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, shipFetch(inOrbitWith(400)));

  fireEvent.click(await screen.findByRole("button", { name: "Navigate" }));

  const dialog = await screen.findByRole("dialog");

  fireEvent.click(within(dialog).getByRole("combobox", { name: "Flight mode" }));
  fireEvent.click(await screen.findByRole("option", { name: "Burn" }));

  await waitFor(() => {
    expect(within(dialog).getByRole("combobox", { name: "Flight mode" }).textContent).toBe("Burn");
  });

  fireEvent.click(within(dialog).getByRole("combobox", { name: "Destination" }));

  const asteroid = await screen.findByRole("option", { name: new RegExp(ASTEROID) });

  expect(asteroid.textContent).toBe(`${ASTEROID} (ENGINEERED_ASTEROID) · ~88 fuel · ~30s (est.)`);
});

it("a destination the tank can't cover is disabled as Not enough fuel", async () => {
  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, shipFetch(inOrbitWith(30)));

  const asteroid = await openDestinations();

  expect(asteroid.textContent).toBe(`${ASTEROID} (ENGINEERED_ASTEROID) · Not enough fuel (~44)`);
  expect(asteroid.getAttribute("aria-disabled")).toBe("true");
});

it("a chosen destination that turns unaffordable disables Go with the reason", async () => {
  // 60 fuel covers the asteroid in CRUISE (44), not in BURN (88).
  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, shipFetch(inOrbitWith(60)));

  fireEvent.click(await openDestinations());

  const dialog = await screen.findByRole("dialog");
  const go = within(dialog).getByRole("button", { name: "Go" });

  expect(go.hasAttribute("disabled")).toBe(false);
  expect(within(dialog).getByText("Flight mode")).toBeTruthy();

  fireEvent.click(within(dialog).getByRole("combobox", { name: "Flight mode" }));
  fireEvent.click(await screen.findByRole("option", { name: "Burn" }));

  await waitFor(() => {
    expect(go.hasAttribute("disabled")).toBe(true);
  });
  expect(document.getElementById(go.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
    "Not enough fuel",
  );
});
