import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import type { MarketTradeGood } from "@projects/spacetraders-api/query";

import { defaultKnownSystems, knowSystems } from "../galaxy/known-systems";
import { defaultPriceBook, recordMarket } from "../market/price-book";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import type { OnSearch } from "../test/render-st";
import { recordedShips } from "../test/ship-fixtures";
import { TradeRoutesScreen } from "./trade-routes-screen";

const RESET = "2026-12-06";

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

// FOOD bought at X1-DG43-A1 for 100 sells at X1-DG43-B7 (326 away) for 250 and at X1-KV7-A1
// (another system, 500 away) for 400; X1-QZ2-A1, in a system never known, pays 900.
beforeEach(() => {
  saveAgent(defaultSessionStore(), {
    id: "PRJ-FX-XDKL258",
    token: "t",
    resetDate: RESET,
    wiped: false,
  });
  knowSystems(defaultKnownSystems(), RESET, ["X1-DG43", "X1-KV7"], "gate");

  const book = defaultPriceBook();
  const seen = new Date();

  recordMarket(
    book,
    { waypointSymbol: "X1-DG43-A1", resetDate: RESET, goods: [food(100, 90)] },
    seen,
  );
  recordMarket(
    book,
    { waypointSymbol: "X1-DG43-B7", resetDate: RESET, goods: [food(300, 250)] },
    seen,
  );
  recordMarket(
    book,
    { waypointSymbol: "X1-KV7-A1", resetDate: RESET, goods: [food(450, 400)] },
    seen,
  );
  recordMarket(
    book,
    { waypointSymbol: "X1-QZ2-A1", resetDate: RESET, goods: [food(950, 900)] },
    seen,
  );
});

// The recorded fleet (in CRUISE), X1-DG43's waypoints, the three systems, and X1-KV7's waypoints
// as the first page the screen asks for.
function places() {
  const systems = loadFixture("systems");
  const kv7 = systems.find(({ path }) => path === "/systems/X1-KV7/waypoints");
  const firstPage = kv7 === undefined ? [] : [{ ...kv7, path: `${kv7.path}?page=1&limit=20` }];

  return fixtureFetch(
    [
      {
        method: "GET",
        path: "/my/ships?page=1&limit=20",
        status: 200,
        body: { data: recordedShips(), meta: { total: 2, page: 1, limit: 20 } },
      },
    ],
    loadFixture("system-waypoints"),
    [...systems, ...firstPage],
  );
}

// Each row's buy market, sell market and trip.
function trips(): Array<Array<string | null>> {
  const table = screen.getByRole("table");

  const headers = within(table)
    .getAllByRole("columnheader")
    .map((header) => header.textContent);

  const column = (name: string) => headers.findIndex((header) => header.startsWith(name));

  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => {
      const cells = within(row).getAllByRole("cell");

      return [column("Buy at"), column("Sell at"), column("Trip")].map(
        (index) =>
          cells[index]?.querySelector("a")?.textContent ?? cells[index]?.textContent ?? null,
      );
    });
}

it("marks each route's trip, with its estimated fuel, and leaves out systems never known", async () => {
  renderSt(<TradeRoutesScreen />, places());

  await waitFor(() => {
    expect(trips()).toEqual([
      ["X1-DG43-A1", "X1-KV7-A1", "Needs a warp · ~500 fuel"],
      ["X1-DG43-A1", "X1-DG43-B7", "In system · ~326 fuel"],
      ["X1-DG43-B7", "X1-KV7-A1", "Needs a warp · ~500 fuel"],
    ]);
  });
});

it("This system only keeps the in-system routes and writes routes.trip to the URL", async () => {
  const onSearch = vi.fn<OnSearch>();

  renderSt(<TradeRoutesScreen />, places(), { onSearch });

  const trip = await screen.findByRole("group", { name: "Trip" });

  fireEvent.click(within(trip).getByRole("button", { name: "This system only 1" }));

  await waitFor(() => {
    expect(trips()).toEqual([["X1-DG43-A1", "X1-DG43-B7", "In system · ~326 fuel"]]);
  });

  expect(onSearch).toHaveBeenLastCalledWith({ "routes.trip": "navigate" }, { replace: false });
});

it("the URL's This system only renders the in-system routes", async () => {
  renderSt(<TradeRoutesScreen />, places(), { search: { "routes.trip": "navigate" } });

  await waitFor(() => {
    expect(trips()).toEqual([["X1-DG43-A1", "X1-DG43-B7", "In system · ~326 fuel"]]);
  });
});
