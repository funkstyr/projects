import { screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";

import { ShipScreen } from "../fleet/ship-screen";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { MarketPanel } from "../system/market-panel";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { SHIP_SYMBOL } from "../test/ship-fixtures";
import { recordedWaypoint } from "../test/waypoint-fixtures";
import { defaultPriceBook, marketPrices, recordMarket } from "./price-book";

const RESET = "2026-12-06";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: RESET, wiped: false };

const HQ = recordedWaypoint();

// The HQ market as the API answers with no ship there: what it trades, no prices.
const marketWithoutShip: Fixture = [
  {
    method: "GET",
    path: `/systems/${HQ.systemSymbol}/waypoints/${HQ.symbol}/market`,
    status: 200,
    body: { data: { symbol: HQ.symbol, exports: [], imports: [], exchange: [] } },
  },
];

it("loading a market with a ship there saves its prices under the agent's reset", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <MarketPanel systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
    fixtureFetch(loadFixture("market"), loadFixture("my-agent")),
  );

  await waitFor(() => {
    expect(marketPrices(defaultPriceBook(), RESET)).toHaveLength(7);
  });

  expect(marketPrices(defaultPriceBook(), RESET)[0]).toMatchObject({
    waypointSymbol: HQ.symbol,
    systemSymbol: HQ.systemSymbol,
  });
});

it("a market without trade goods saves nothing and says when its prices were last seen", async () => {
  saveAgent(defaultSessionStore(), agent);

  recordMarket(
    defaultPriceBook(),
    {
      waypointSymbol: HQ.symbol,
      resetDate: RESET,
      goods: [
        {
          symbol: "FOOD",
          type: "IMPORT",
          tradeVolume: 81,
          supply: "MODERATE",
          purchasePrice: 4442,
          sellPrice: 2131,
        },
      ],
    },
    new Date(Date.now() - 12 * 60_000),
  );

  renderSt(
    <MarketPanel systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
    fixtureFetch(marketWithoutShip, loadFixture("my-agent")),
  );

  expect(await screen.findByText("Prices seen 12 minutes ago")).toBeTruthy();
  expect(marketPrices(defaultPriceBook(), RESET)).toHaveLength(1);
});

it("a market never seen says nothing about prices seen", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <MarketPanel systemSymbol={HQ.systemSymbol} waypointSymbol={HQ.symbol} />,
    fixtureFetch(marketWithoutShip, loadFixture("my-agent")),
  );

  expect(await screen.findByText("Prices show while one of your ships is here")).toBeTruthy();
  expect(screen.queryByText(/Prices seen/)).toBeNull();
});

it("a ship docked at a market saves its prices from the cargo table", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(loadFixture("ship-with-food"), loadFixture("market")),
  );

  await waitFor(() => {
    expect(marketPrices(defaultPriceBook(), RESET)).toHaveLength(7);
  });
});
