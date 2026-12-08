import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Ship } from "@projects/spacetraders-api/query";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { postBodies } from "../test/post-bodies";
import { renderSt } from "../test/render-st";
import {
  holding,
  recordedShip,
  SHIP_SYMBOL,
  shipFixture,
  withModule,
  withStatus,
} from "../test/ship-fixtures";
import { SURVEY_AGENT } from "../test/survey-fixtures";
import { ShipScreen } from "./ship-screen";

// The hand-built refine fixture's time: its cooldown ends 30 s later.
const NOW = Date.parse("2026-12-07T18:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  saveAgent(defaultSessionStore(), SURVEY_AGENT);
});

afterEach(() => {
  vi.useRealTimers();
});

// The command ship in orbit with an ore refinery and 30 IRON_ORE in the hold.
function oreRefiner(): Ship {
  return holding(
    withModule(withStatus(recordedShip(), "IN_ORBIT"), "MODULE_ORE_REFINERY_I"),
    "IRON_ORE",
    30,
  );
}

function render(ship: Ship, ...more: Array<ReturnType<typeof loadFixture>>) {
  const posts = postBodies(fixtureFetch(shipFixture(ship), ...more));

  renderSt(<ShipScreen shipSymbol={ship.symbol} />, posts.fetch);

  return posts;
}

function statusTexts(): Array<string> {
  return screen.getAllByRole("status").map((status) => status.textContent);
}

async function options(): Promise<Array<string>> {
  fireEvent.click(await screen.findByRole("combobox", { name: "Refine into" }));

  const listbox = await screen.findByRole("listbox");

  return within(listbox)
    .getAllByRole("option")
    .map((option) => option.textContent);
}

it("lists the refinery's products with the hold's ore, and says consumption isn't published", async () => {
  render(oreRefiner());

  expect(await options()).toEqual([
    "IRON · 30 IRON_ORE in the hold",
    "COPPER · no COPPER_ORE in the hold",
    "SILVER · no SILVER_ORE in the hold",
    "GOLD · no GOLD_ORE in the hold",
    "ALUMINUM · no ALUMINUM_ORE in the hold",
    "PLATINUM · no PLATINUM_ORE in the hold",
    "URANITE · no URANITE_ORE in the hold",
    "MERITIUM · no MERITIUM_ORE in the hold",
  ]);
  expect(
    screen.getByText(
      "The API doesn't say how much ore each product takes: the server says if the hold is short.",
    ),
  ).toBeTruthy();
});

it("Refine posts the product held most; the result is announced, the hold and cooldown follow", async () => {
  const posts = render(oreRefiner(), loadFixture("refine"));

  await waitFor(() => {
    expect(screen.getByRole("combobox", { name: "Refine into" }).textContent).toContain("IRON");
  });

  fireEvent.click(screen.getByRole("button", { name: "Refine" }));

  await waitFor(() => {
    expect(statusTexts()).toContain("Refined 30 IRON_ORE into 10 IRON");
  });

  expect(posts.bodies).toEqual([{ produce: "IRON" }]);
  expect((await screen.findByRole("button", { name: /^Refine \(/ })).hasAttribute("disabled")).toBe(
    true,
  );
  expect(within(screen.getByRole("table")).getByRole("cell", { name: "IRON" })).toBeTruthy();
});

it("a refused Refine shows the server's message", async () => {
  const message = "Ship PRJ-FX-XDKL258-1 does not have enough COPPER_ORE to refine.";

  const posts = render(oreRefiner(), [
    {
      method: "POST",
      path: `/my/ships/${SHIP_SYMBOL}/refine`,
      status: 400,
      body: { error: { code: 4245, message } },
    },
  ]);

  await options();
  fireEvent.click(await screen.findByRole("option", { name: /^COPPER/ }));
  fireEvent.click(screen.getByRole("button", { name: "Refine" }));

  expect((await screen.findByRole("alert")).textContent).toBe(message);
  expect(posts.bodies).toEqual([{ produce: "COPPER" }]);
});

it("a fuel refinery offers only FUEL", async () => {
  render(withModule(withStatus(recordedShip(), "IN_ORBIT"), "MODULE_FUEL_REFINERY_I"));

  expect(await options()).toEqual(["FUEL · no HYDROCARBON in the hold"]);
});

it("no refinery, no Refine", async () => {
  render(withStatus(recordedShip(), "IN_ORBIT"));

  expect(await screen.findByRole("button", { name: "Dock" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Refine/ })).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Refine into" })).toBeNull();
});
