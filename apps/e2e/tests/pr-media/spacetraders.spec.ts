import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { AGENT_SYMBOL, replayFixtures } from "../spacetraders/replay";
import { recordFlow } from "./media";

const SHIP = `${AGENT_SYMBOL}-1`;
const SYSTEM = "X1-DG43";
const SECOND_AGENT = "PRJ-FX-SECOND";

const FIXTURES = [
  "status",
  "my-agent",
  "contracts",
  "my-ships",
  "ship",
  "market",
  "system-waypoints",
  "waypoint",
  "shipyard",
  "agents-page-1",
];

// Nothing leaves for another host: recordFlow's page isn't the replay suite's `page`, so it
// gets the same guard by hand (routes added later win, so the fixtures answer first).
async function blockOtherHosts(page: Page): Promise<Array<string>> {
  const missed: Array<string> = [];

  await page.route(
    (url) => url.hostname !== "localhost" && url.hostname !== "127.0.0.1",
    async (route) => {
      missed.push(`${route.request().method()} ${route.request().url()}`);

      await route.abort();
    },
  );

  return missed;
}

// SpaceTraders on a phone against replayed fixtures: the overview, the fleet, a ship, the
// system map, a waypoint's market, contracts, the leaderboard, and the Account screen.
test(
  "SpaceTraders: overview, fleet, ship, system, contracts, agents, account",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "spacetraders");
    const { page } = flow;

    const missed = await blockOtherHosts(page);

    await replayFixtures(page, FIXTURES, { otherAgents: [SECOND_AGENT] });

    await page.goto("spacetraders");
    await expect(page.getByRole("heading", { name: AGENT_SYMBOL, level: 1 })).toBeVisible();
    await flow.snap("overview");

    await page.goto("spacetraders/fleet");
    await expect(page.getByRole("link", { name: SHIP })).toBeVisible();
    await flow.snap("fleet");

    await page.goto(`spacetraders/fleet/${SHIP}`);
    await expect(page.getByRole("heading", { name: SHIP })).toBeVisible();
    await flow.snap("ship");

    await page.goto(`spacetraders/systems/${SYSTEM}`);
    await expect(page.getByRole("heading", { name: SYSTEM })).toBeVisible();
    await flow.snap("system");

    await page.goto(`spacetraders/systems/${SYSTEM}/${SYSTEM}-A1`);
    await expect(page.getByRole("heading", { name: `${SYSTEM}-A1` })).toBeVisible();
    await flow.snap("waypoint-market");

    await page.goto("spacetraders/contracts");
    await expect(page.getByRole("heading", { name: "Contracts" })).toBeVisible();
    await flow.snap("contracts");

    await page.goto("spacetraders/agents");
    await expect(page.getByRole("heading", { name: "Agents" })).toBeVisible();
    await flow.snap("agents");

    await page.goto("spacetraders/account");
    await expect(page.getByRole("list", { name: "Saved agents" })).toBeVisible();
    await flow.snap("account");

    await flow.finish();

    expect(missed, "requests no fixture answered").toEqual([]);
  },
);
