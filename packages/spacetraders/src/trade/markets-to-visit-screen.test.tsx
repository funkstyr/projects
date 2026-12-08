import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, it } from "vitest";

import type { Market, MarketTradeGood, TradeSymbol } from "@projects/spacetraders-api/query";

import { defaultPriceBook, marketPrices, recordMarket } from "../market/price-book";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { syntheticWaypoints, waypointPages } from "../test/waypoint-fixtures";
import { TradeRoutesScreen } from "./trade-routes-screen";

const RESET = "2026-12-06";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: RESET, wiped: false };

// Three marketplaces: W1 has saved prices, W2 exports FOOD, W3 only imports IRON_ORE.
const SYSTEM = "X1-T";
const [W1, W2, W3] = ["X1-T-W1", "X1-T-W2", "X1-T-W3"];

function food(): MarketTradeGood {
  return {
    symbol: "FOOD",
    type: "EXCHANGE",
    tradeVolume: 100,
    supply: "MODERATE",
    purchasePrice: 100,
    sellPrice: 90,
  };
}

function seePrices(waypointSymbol: string): void {
  recordMarket(
    defaultPriceBook(),
    { waypointSymbol, resetDate: RESET, goods: [food()] },
    new Date(),
  );
}

function tradeList(symbol: TradeSymbol) {
  return [{ symbol, name: symbol, description: "" }];
}

function publicMarket(symbol: string, lists: Partial<Market>): Fixture[number] {
  return {
    method: "GET",
    path: `/systems/${SYSTEM}/waypoints/${symbol}/market`,
    status: 200,
    body: { data: { symbol, exports: [], imports: [], exchange: [], ...lists } },
  };
}

const noShips: Fixture = [
  {
    method: "GET",
    path: "/my/ships?page=1&limit=20",
    status: 200,
    body: { data: [], meta: { total: 0, page: 1, limit: 20 } },
  },
];

type RecordingFetch = { fetch: typeof fetch; paths: Array<string> };

// Every path requested, without the /v2 prefix.
function recordingFetch(inner: typeof fetch): RecordingFetch {
  const paths: Array<string> = [];

  const handler = (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));

    paths.push(url.pathname.replace(/^\/v2/, ""));

    return inner(input, init);
  };

  return { fetch: Object.assign(handler, { preconnect: () => undefined }), paths };
}

function serve() {
  return recordingFetch(
    fixtureFetch(noShips, waypointPages(SYSTEM, syntheticWaypoints(SYSTEM, 3)), [
      publicMarket(W2, { exports: tradeList("FOOD") }),
      publicMarket(W3, { imports: tradeList("IRON_ORE") }),
    ]),
  );
}

function marketsSection(): HTMLElement {
  return screen.getByRole("region", { name: "Markets to visit" });
}

it("lists unseen markets trading a priced good, with the goods and a link, asking only the systems with prices", async () => {
  saveAgent(defaultSessionStore(), agent);
  seePrices(W1);

  const api = serve();

  renderSt(<TradeRoutesScreen />, api.fetch);

  const link = await screen.findByRole("link", { name: W2 });

  expect(link.getAttribute("href")).toBe(`/spacetraders/systems/${SYSTEM}/${W2}`);
  expect(within(marketsSection()).getByText("Trades FOOD")).toBeTruthy();
  expect(within(marketsSection()).queryByText(W3)).toBeNull();

  await waitFor(() => {
    expect(api.paths).toContain(`/systems/${SYSTEM}/waypoints/${W3}/market`);
  });

  expect(api.paths).not.toContain(`/systems/${SYSTEM}/waypoints/${W1}/market`);
  expect(
    api.paths.filter((path) => !path.startsWith("/my/") && !path.startsWith(`/systems/${SYSTEM}/`)),
  ).toEqual([]);
});

it("a market drops off the list once a ship sees its prices", async () => {
  saveAgent(defaultSessionStore(), agent);
  seePrices(W1);

  renderSt(<TradeRoutesScreen />, serve().fetch);

  await screen.findByRole("link", { name: W2 });

  act(() => {
    seePrices(W2);
  });

  await waitFor(() => {
    expect(within(marketsSection()).queryByRole("link", { name: W2 })).toBeNull();
  });
  expect(within(marketsSection()).getByText(/No unvisited market/)).toBeTruthy();
});

it("saves the prices a market answers with when one of your ships is there, and doesn't list it", async () => {
  saveAgent(defaultSessionStore(), agent);
  seePrices(W1);

  renderSt(
    <TradeRoutesScreen />,
    fixtureFetch(noShips, waypointPages(SYSTEM, syntheticWaypoints(SYSTEM, 3)), [
      publicMarket(W2, { exports: tradeList("FOOD"), tradeGoods: [{ ...food(), sellPrice: 500 }] }),
      publicMarket(W3, { imports: tradeList("IRON_ORE") }),
    ]),
  );

  await waitFor(() => {
    expect(marketPrices(defaultPriceBook(), RESET).map((row) => row.waypointSymbol)).toContain(W2);
  });

  expect(await within(marketsSection()).findByText(/No unvisited market/)).toBeTruthy();
  expect(within(marketsSection()).queryByRole("link", { name: W2 })).toBeNull();
});

it("says the lookup failed rather than that no market trades the goods", async () => {
  saveAgent(defaultSessionStore(), agent);
  seePrices(W1);

  renderSt(
    <TradeRoutesScreen />,
    fixtureFetch(noShips, [
      {
        method: "GET",
        path: `/systems/${SYSTEM}/waypoints?page=1&limit=20`,
        status: 500,
        body: { error: { message: "Server error", code: 500 } },
      },
    ]),
  );

  expect(await within(marketsSection()).findByText(/Could not look up every market/)).toBeTruthy();
  expect(within(marketsSection()).queryByText(/No unvisited market/)).toBeNull();
});
