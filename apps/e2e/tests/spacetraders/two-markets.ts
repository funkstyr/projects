import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { type } from "arktype";

import type { FixtureEntry } from "./fixture-match";
import { fixtureBody, replayFixtures } from "./replay";

export const HQ_MARKET = "X1-DG43-A1";
export const OTHER_MARKET = "X1-DG43-B7";

// The recorded HQ market buys FOOD at 4,442; this hand-built market sells it for 6,000.
export const FOOD_PROFIT_PER_UNIT = 6000 - 4442;

const anyBody = type({ data: "object" });

// A second marketplace in the recorded system: the HQ waypoint's data under another symbol, and
// a market that pays well for FOOD.
export function otherMarket(): Array<FixtureEntry> {
  const hq = fixtureBody("waypoint", anyBody);

  return [
    {
      method: "GET",
      path: `/systems/X1-DG43/waypoints/${OTHER_MARKET}`,
      status: 200,
      body: { data: { ...hq.data, symbol: OTHER_MARKET } },
    },
    {
      method: "GET",
      path: `/systems/X1-DG43/waypoints/${OTHER_MARKET}/market`,
      status: 200,
      body: {
        data: {
          symbol: OTHER_MARKET,
          exports: [],
          imports: [],
          exchange: [],
          tradeGoods: [
            {
              symbol: "FOOD",
              type: "EXCHANGE",
              tradeVolume: 100,
              supply: "SCARCE",
              purchasePrice: 6500,
              sellPrice: 6000,
            },
          ],
        },
      },
    },
  ];
}

// Opens both markets' waypoints, so the client saves both price lists.
export async function visitTwoMarkets(page: Page): Promise<void> {
  await replayFixtures(page, ["status", "my-agent", "my-ships", "waypoint", "market", "shipyard"], {
    extra: otherMarket(),
  });

  for (const market of [HQ_MARKET, OTHER_MARKET]) {
    await page.goto(`spacetraders/systems/X1-DG43/${market}`);

    await expect(page.getByRole("cell", { name: "FOOD" }).first()).toBeVisible();
  }
}
