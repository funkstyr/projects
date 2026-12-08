import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { MarketTradeGood } from "@projects/spacetraders-api/query";

import { defaultPriceBook, recordMarket } from "../market/price-book";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import type { OnSearch } from "../test/render-st";
import { recordedShips } from "../test/ship-fixtures";
import { TradeRoutesScreen } from "./trade-routes-screen";

const RESET = "2026-12-06";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: RESET, wiped: false };

const A = "X1-DG43-A1";
const B = "X1-DG43-B7";

function good(symbol: MarketTradeGood["symbol"], buy: number, sell: number): MarketTradeGood {
  return {
    symbol,
    type: "EXCHANGE",
    tradeVolume: 100,
    supply: "MODERATE",
    purchasePrice: buy,
    sellPrice: sell,
  };
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

// FOOD: buy at A for 100, sell at B for 250. FUEL: buy at B for 70, sell at A for 80.
function seedTwoMarkets(): void {
  const book = defaultPriceBook();

  recordMarket(
    book,
    { waypointSymbol: A, resetDate: RESET, goods: [good("FOOD", 100, 90), good("FUEL", 75, 80)] },
    minutesAgo(12),
  );
  recordMarket(
    book,
    { waypointSymbol: B, resetDate: RESET, goods: [good("FOOD", 300, 250), good("FUEL", 70, 65)] },
    minutesAgo(3),
  );
}

function routeRows(): Array<Array<string>> {
  return within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .slice(0, 7)
        .map((cell) => cell.textContent),
    );
}

// The recorded fleet: the first ship has 40 cargo free, the second none.
const fleet = () =>
  fixtureFetch([
    {
      method: "GET",
      path: "/my/ships?page=1&limit=20",
      status: 200,
      body: { data: recordedShips(), meta: { total: 2, page: 1, limit: 20 } },
    },
  ]);

it("ranks routes from the saved prices for the ship with the most free cargo", async () => {
  saveAgent(defaultSessionStore(), agent);
  seedTwoMarkets();

  renderSt(<TradeRoutesScreen />, fleet());

  expect(await screen.findByText("PRJ-FX-XDKL258-1 · 40 free")).toBeTruthy();

  expect(routeRows()).toEqual([
    [
      "FOOD",
      `${A}100 · 12 minutes ago`,
      `${B}250 · 3 minutes ago`,
      "150",
      "40",
      "6,000",
      "12 minutes ago",
    ],
    [
      "FUEL",
      `${B}70 · 3 minutes ago`,
      `${A}80 · 12 minutes ago`,
      "10",
      "40",
      "400",
      "12 minutes ago",
    ],
  ]);

  const firstRow = screen.getAllByRole("row")[1];

  expect(
    within(firstRow ?? document.body)
      .getByRole("link", { name: B })
      .getAttribute("href"),
  ).toBe(`/spacetraders/systems/X1-DG43/${B}`);
});

it("picking a ship with a full hold sizes every trip at nothing", async () => {
  saveAgent(defaultSessionStore(), agent);
  seedTwoMarkets();

  renderSt(<TradeRoutesScreen />, fleet());

  fireEvent.click(await screen.findByRole("combobox", { name: "Ship for the trip" }));
  fireEvent.click(await screen.findByRole("option", { name: "PRJ-FX-XDKL258-2 · 0 free" }));

  await waitFor(() => {
    expect(routeRows().map((cells) => [cells[0], cells[4], cells[5]])).toEqual([
      ["FOOD", "0", "0"],
      ["FUEL", "0", "0"],
    ]);
  });
});

it("a good chip filters the routes and writes routes.good to the URL", async () => {
  saveAgent(defaultSessionStore(), agent);
  seedTwoMarkets();

  const onSearch = vi.fn<OnSearch>();

  renderSt(<TradeRoutesScreen />, fleet(), { onSearch });

  const goods = await screen.findByRole("group", { name: "Good" });

  fireEvent.click(within(goods).getByRole("button", { name: "FUEL 1" }));

  await waitFor(() => {
    expect(routeRows().map((cells) => cells[0])).toEqual(["FUEL"]);
  });

  expect(onSearch).toHaveBeenLastCalledWith({ "routes.good": "FUEL" }, { replace: false });
});

it("the URL's filter and sort render the table that way", async () => {
  saveAgent(defaultSessionStore(), agent);
  seedTwoMarkets();

  renderSt(<TradeRoutesScreen />, fleet(), {
    search: { "routes.age": "hour", "routes.sort": "-profitPerUnit", "routes.q": "x1-dg43-b7" },
  });

  await waitFor(() => {
    expect(routeRows().map((cells) => cells[0])).toEqual(["FOOD", "FUEL"]);
  });
});

it("prices seen under another reset don't make routes", async () => {
  saveAgent(defaultSessionStore(), { ...agent, resetDate: "2027-01-01" });
  seedTwoMarkets();

  renderSt(<TradeRoutesScreen />, fleet());

  expect(await screen.findByText(/No market prices yet/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Go to your fleet" }).getAttribute("href")).toBe(
    "/spacetraders/fleet",
  );
  expect(screen.queryByRole("table")).toBeNull();
});

it("prices with no profitable route say so", async () => {
  saveAgent(defaultSessionStore(), agent);
  recordMarket(
    defaultPriceBook(),
    { waypointSymbol: A, resetDate: RESET, goods: [good("FOOD", 100, 90)] },
    minutesAgo(1),
  );

  renderSt(<TradeRoutesScreen />, fleet());

  expect(await screen.findByText("No profitable routes in the saved prices")).toBeTruthy();
});
