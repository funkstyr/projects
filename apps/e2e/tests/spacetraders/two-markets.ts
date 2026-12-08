import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { type } from "arktype";

import type { FixtureEntry } from "./fixture-match";
import { fixtureBodies, fixtureBody, replayFixtures } from "./replay";

export const HQ_MARKET = "X1-DG43-A1";
export const OTHER_MARKET = "X1-DG43-B7";

// A marketplace whose public trade list names FOOD, its prices never seen: a market to visit.
export const MARKET_TO_VISIT = "X1-DG43-BE5F";

// The recorded HQ market buys FOOD at 4,442; this hand-built market sells it for 6,000.
export const FOOD_PROFIT_PER_UNIT = 6000 - 4442;

const anyBody = type({ data: "object" });

const waypointsPage = type({
  data: type({ symbol: "string", traits: type({ symbol: "string" }).array() }).array(),
});

// The public answer (trade lists, no prices) of every other marketplace in the recorded system,
// which the Trade routes screen asks for its Markets to visit: only MARKET_TO_VISIT lists a good.
function publicMarkets(): Array<FixtureEntry> {
  return fixtureBodies("system-waypoints", waypointsPage)
    .flatMap((page) => page.data)
    .filter(
      (waypoint) =>
        waypoint.traits.some((trait) => trait.symbol === "MARKETPLACE") &&
        waypoint.symbol !== HQ_MARKET &&
        waypoint.symbol !== OTHER_MARKET,
    )
    .map((waypoint) => ({
      method: "GET",
      path: `/systems/X1-DG43/waypoints/${waypoint.symbol}/market`,
      status: 200,
      body: {
        data: {
          symbol: waypoint.symbol,
          exports:
            waypoint.symbol === MARKET_TO_VISIT
              ? [{ symbol: "FOOD", name: "Food", description: "Food." }]
              : [],
          imports: [],
          exchange: [],
        },
      },
    }));
}

// A second marketplace in the recorded system: the HQ waypoint's data under another symbol, and
// a market that pays well for FOOD; and the other marketplaces' public trade lists.
export function otherMarkets(): Array<FixtureEntry> {
  const hq = fixtureBody("waypoint", anyBody);

  return [
    ...publicMarkets(),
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
  await replayFixtures(
    page,
    ["status", "my-agent", "my-ships", "waypoint", "market", "shipyard", "system-waypoints"],
    { extra: otherMarkets() },
  );

  for (const market of [HQ_MARKET, OTHER_MARKET]) {
    await page.goto(`spacetraders/systems/X1-DG43/${market}`);

    await expect(page.getByRole("cell", { name: "FOOD" }).first()).toBeVisible();
  }
}
