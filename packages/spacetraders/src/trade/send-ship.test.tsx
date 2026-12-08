import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, it } from "vitest";

import type { MarketTradeGood, Ship } from "@projects/spacetraders-api/query";

import { defaultPriceBook, recordMarket } from "../market/price-book";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { postBodies } from "../test/post-bodies";
import { renderSt } from "../test/render-st";
import { recordedShip, shipFixture, withStatus } from "../test/ship-fixtures";
import { TradeRoutesScreen } from "./trade-routes-screen";

const RESET = "2026-12-06";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: RESET, wiped: false };

// The recorded ship is at HQ (A1); the recorded navigate flies it to BE5F.
const HQ = "X1-DG43-A1";
const BE5F = "X1-DG43-BE5F";

function food(buy: number, sell: number): MarketTradeGood {
  return {
    symbol: "FOOD",
    type: "EXCHANGE",
    tradeVolume: 100,
    supply: "MODERATE",
    purchasePrice: buy,
    sellPrice: sell,
  };
}

// FOOD is cheap at BE5F and dear at HQ: the route buys at BE5F.
function seedRoute(): void {
  for (const [market, buy, sell] of [
    [BE5F, 100, 90],
    [HQ, 400, 300],
  ] as const) {
    recordMarket(
      defaultPriceBook(),
      { waypointSymbol: market, resetDate: RESET, goods: [food(buy, sell)] },
      new Date(),
    );
  }
}

function fleetOf(ship: Ship): Fixture {
  return [
    {
      method: "GET",
      path: "/my/ships?page=1&limit=20",
      status: 200,
      body: { data: [ship], meta: { total: 1, page: 1, limit: 20 } },
    },
  ];
}

it("Send ship opens the navigate dialog with the route's buy market chosen, and Go flies there", async () => {
  saveAgent(defaultSessionStore(), agent);
  seedRoute();

  const inOrbit = withStatus(recordedShip(), "IN_ORBIT");

  const posts = postBodies(
    fixtureFetch(
      fleetOf(inOrbit),
      shipFixture(inOrbit),
      loadFixture("system-waypoints"),
      loadFixture("navigate"),
    ),
  );

  renderSt(<TradeRoutesScreen />, posts.fetch);

  fireEvent.click(await screen.findByRole("button", { name: "Send ship" }));

  const dialog = await screen.findByRole("dialog", { name: `Navigate ${inOrbit.symbol}` });

  await waitFor(() => {
    expect(within(dialog).getByRole("combobox", { name: "Destination" }).textContent).toContain(
      BE5F,
    );
  });

  fireEvent.click(within(dialog).getByRole("button", { name: "Go" }));

  await waitFor(() => {
    expect(posts.bodies).toEqual([{ waypointSymbol: BE5F }]);
  });
});

it("Send ship is disabled with the reason when the ship can't go", async () => {
  saveAgent(defaultSessionStore(), agent);
  seedRoute();

  renderSt(<TradeRoutesScreen />, fixtureFetch(fleetOf(withStatus(recordedShip(), "DOCKED"))));

  const send = await screen.findByRole("button", { name: "Send ship" });

  expect(send.hasAttribute("disabled") || send.getAttribute("aria-disabled") === "true").toBe(true);
  expect(screen.getByText("Docked: orbit first")).toBeTruthy();
  expect(send.getAttribute("aria-describedby")).toBe(screen.getByText("Docked: orbit first").id);
});
