import { expect, test } from "@playwright/test";
import type { Browser, Page, TestInfo } from "@playwright/test";

import {
  ASTEROID,
  flightModeAtAsteroid,
  jumpArrival,
  JUMP_TIME,
  shipAtAsteroid,
  shipAtGate,
  shipAtGasGiant,
  shipWithOreRefinery,
  shipWithWarpDrive,
  kv7Waypoint,
  SURVEY_TIME,
  WARP_TIME,
} from "../spacetraders/asteroid";
import { AGENT_SYMBOL, loadFixture, replayFixtures, serveEntries } from "../spacetraders/replay";
import { MARKET_TO_VISIT, OTHER_MARKET, otherMarkets } from "../spacetraders/two-markets";
import { recordFlow } from "./media";
import type { MediaFlow } from "./media";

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
  "systems",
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

type Screen = (flow: MediaFlow) => Promise<void>;

// One SpaceTraders flow on a phone against replayed fixtures, so `bun pr-media --grep` can post
// only the screens a change touches (`--grep "SpaceTraders: trade"`); "SpaceTraders" takes all.
function screenFlow(title: string, name: string, screen: Screen): void {
  test(`SpaceTraders: ${title}`, { tag: "@pr-media" }, async ({ browser }, testInfo) => {
    await recordScreen(browser, testInfo, name, screen);
  });
}

async function recordScreen(
  browser: Browser,
  testInfo: TestInfo,
  name: string,
  screen: Screen,
): Promise<void> {
  const flow = await recordFlow(browser, testInfo, `spacetraders-${name}`);

  const missed = await blockOtherHosts(flow.page);

  await replayFixtures(flow.page, FIXTURES, {
    otherAgents: [SECOND_AGENT],
    extra: otherMarkets(),
  });

  await screen(flow);

  await flow.finish();

  expect(missed, "requests no fixture answered").toEqual([]);
}

screenFlow("overview", "overview", async ({ page, snap }) => {
  await page.goto("spacetraders");
  await expect(page.getByRole("heading", { name: AGENT_SYMBOL, level: 1 })).toBeVisible();
  await snap("overview");
});

screenFlow("fleet and a ship", "fleet", async ({ page, snap }) => {
  await page.goto("spacetraders/fleet");
  await expect(page.getByRole("link", { name: SHIP })).toBeVisible();
  await snap("fleet");

  // On a phone the facets sit behind Filters: Role, Status, System and Capability.
  await page.getByRole("button", { name: "Filters" }).click();

  const sheet = page.getByRole("dialog", { name: "Filters" });

  await expect(sheet.getByRole("group", { name: "Capability" })).toBeVisible();
  await sheet.getByRole("group", { name: "Capability" }).scrollIntoViewIfNeeded();
  await snap("fleet-filters");

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  await page.goto(`spacetraders/fleet/${SHIP}`);
  await expect(page.getByRole("heading", { name: SHIP })).toBeVisible();
  await snap("ship");
});

// On a phone the waypoint table's Type and Trait chips sit behind one Filters button.
screenFlow("system map and its waypoint filters", "system", async ({ page, snap }) => {
  await page.goto(`spacetraders/systems/${SYSTEM}`);
  await expect(page.getByRole("heading", { name: SYSTEM })).toBeVisible();
  await snap("system");

  const filters = page.getByRole("button", { name: "Filters" });

  await filters.scrollIntoViewIfNeeded();
  await snap("system-filters");

  await filters.click();

  const sheet = page.getByRole("dialog", { name: "Filters" });

  await expect(sheet).toBeVisible();
  await snap("system-filters-sheet");

  await sheet.getByRole("button", { name: /^Marketplace \d+$/ }).click();
  await snap("system-filters-chosen");

  await sheet.getByRole("button", { name: /^Show \d+ waypoints$/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Filters, 1 on" })).toBeVisible();
  await snap("system-filtered");
});

screenFlow("a waypoint's market", "market", async ({ page, snap }) => {
  await page.goto(`spacetraders/systems/${SYSTEM}/${SYSTEM}-A1`);
  await expect(page.getByRole("heading", { name: `${SYSTEM}-A1` })).toBeVisible();
  await snap("waypoint-market");
});

// Both markets seen first (not snapped), so Trade routes has a route: FOOD from HQ to the other.
screenFlow("trade routes and markets to visit", "trade", async ({ page, snap }) => {
  for (const market of [`${SYSTEM}-A1`, OTHER_MARKET]) {
    await page.goto(`spacetraders/systems/${SYSTEM}/${market}`);
    await expect(page.getByRole("cell", { name: "FOOD" }).first()).toBeVisible();
  }

  await page
    .getByRole("navigation", { name: "SpaceTraders" })
    .getByRole("link", { name: "Trade" })
    .click();
  await expect(page.getByRole("link", { name: OTHER_MARKET }).first()).toBeVisible();
  await snap("trade-routes");

  const toVisit = page.getByRole("region", { name: "Markets to visit" });

  await expect(toVisit.getByRole("link", { name: MARKET_TO_VISIT })).toBeVisible();
  await toVisit.scrollIntoViewIfNeeded();
  await snap("markets-to-visit");
});

screenFlow("surveys and extracting with one", "surveys", async ({ page, snap }) => {
  await page.clock.install({ time: SURVEY_TIME });
  await serveEntries(page, [
    ...shipAtAsteroid(),
    ...loadFixture("survey"),
    ...loadFixture("extract-with-survey"),
  ]);

  await page.goto(`spacetraders/fleet/${AGENT_SYMBOL}-1`);
  await expect(page.getByRole("button", { name: "Survey" })).toBeEnabled();
  await snap("survey-ready");

  await page.getByRole("button", { name: "Survey" }).click();

  const surveys = page.getByRole("region", { name: "Surveys" });

  await expect(surveys.getByRole("listitem")).toHaveCount(2);
  await surveys.scrollIntoViewIfNeeded();
  await snap("surveys");

  await page.clock.fastForward("01:15");
  await page.getByRole("button", { name: "Extract", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Extracted" })).toHaveText(
    "Extracted 5 IRON_ORE",
  );
  await page.getByRole("region", { name: "Actions" }).scrollIntoViewIfNeeded();
  await snap("extracted-with-survey");
});

screenFlow("siphon at a gas giant", "siphon", async ({ page, snap }) => {
  await page.clock.install({ time: SURVEY_TIME });
  await serveEntries(page, [...shipAtGasGiant(), ...loadFixture("siphon")]);

  await page.goto(`spacetraders/fleet/${AGENT_SYMBOL}-1`);
  await expect(page.getByRole("button", { name: "Siphon" })).toBeEnabled();
  await snap("siphon-ready");

  await page.getByRole("button", { name: "Siphon" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Siphoned" })).toHaveText(
    "Siphoned 7 HYDROCARBON",
  );
  await snap("siphoned");
});

screenFlow("refine ore", "refine", async ({ page, snap }) => {
  await page.clock.install({ time: SURVEY_TIME });
  await serveEntries(page, [...shipWithOreRefinery(), ...loadFixture("refine")]);

  await page.goto(`spacetraders/fleet/${AGENT_SYMBOL}-1`);
  await page.getByRole("combobox", { name: "Refine into" }).click();
  await expect(page.getByRole("option", { name: "IRON · 30 IRON_ORE in the hold" })).toBeVisible();
  await snap("refine-products");

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Refine", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Refined" })).toHaveText(
    "Refined 30 IRON_ORE into 10 IRON",
  );
  await snap("refined");
});

screenFlow("galaxy and looking up a system", "galaxy", async ({ page, snap }) => {
  await page.goto("spacetraders/galaxy");
  await expect(page.getByRole("link", { name: "X1-DG43" })).toBeVisible();
  await snap("galaxy");

  await page.getByRole("textbox", { name: "System symbol" }).fill("X1-KV7");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByRole("link", { name: "X1-KV7" })).toBeVisible();
  await snap("galaxy-looked-up");
});

screenFlow("navigate estimates", "navigate", async ({ page, snap }) => {
  await serveEntries(page, [...shipAtAsteroid(), ...flightModeAtAsteroid("DRIFT")]);
  await page.goto(`spacetraders/fleet/${SHIP}`);

  await page.getByRole("button", { name: "Navigate" }).click();
  await page.getByRole("combobox", { name: "Destination" }).click();
  await expect(page.getByRole("option", { name: /\(est\.\)$/ }).first()).toBeVisible();
  await snap("destinations");

  await page.keyboard.press("Escape");
  await page.getByRole("dialog").getByRole("combobox", { name: "Flight mode" }).click();
  await page.getByRole("option", { name: "Drift" }).click();
  await expect(page.getByText("At X1-DG43-BE5F (DRIFT)")).toBeVisible();

  // Opened again, as a player would after switching to Drift.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Navigate" }).click();
  await page.getByRole("combobox", { name: "Destination" }).click();
  await expect(page.getByRole("option", { name: /~1 fuel/ }).first()).toBeVisible();
  await snap("destinations-drift");
});

screenFlow("jump through a gate", "jump", async ({ page, snap }) => {
  await page.clock.install({ time: JUMP_TIME });
  await serveEntries(page, [
    ...shipAtGate(),
    ...loadFixture("jump-gate"),
    ...loadFixture("jump"),
    ...jumpArrival(),
  ]);
  await page.goto(`spacetraders/fleet/${SHIP}`);

  await page.getByRole("button", { name: "Navigate" }).click();

  const dialog = page.getByRole("dialog");

  await dialog.getByRole("combobox", { name: "Jump to" }).click();
  await expect(page.getByRole("option", { name: /through/ }).first()).toBeVisible();
  await snap("connections");

  await page.getByRole("option", { name: "X1-KV7 through X1-KV7-I52" }).click();
  await snap("jump-ready");

  await dialog.getByRole("button", { name: "Jump" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: "X1-KV7-I52" })).toBeVisible();
  await snap("jumped");
});

screenFlow("warp to a known system", "warp", async ({ page, snap }) => {
  await page.clock.install({ time: WARP_TIME });
  await serveEntries(page, [
    ...shipWithWarpDrive(),
    ...loadFixture("jump-gate"),
    ...loadFixture("warp"),
    kv7Waypoint("X1-KV7-A1"),
  ]);

  // The gate's page makes its two connections known systems: what Warp lists.
  await page.goto(`spacetraders/systems/${SYSTEM}/X1-DG43-I58`);
  await expect(page.getByRole("list", { name: "Connections" }).getByRole("link")).toHaveCount(2);

  await page.goto(`spacetraders/fleet/${SHIP}`);
  await page.getByRole("button", { name: "Navigate" }).click();

  const dialog = page.getByRole("dialog");

  await dialog.getByRole("combobox", { name: "Warp to" }).click();
  await expect(page.getByRole("option", { name: /^X1-KV7 ·/ })).toBeVisible();
  await snap("warp-systems");

  await page.getByRole("option", { name: /^X1-KV7 ·/ }).click();
  await dialog.getByRole("combobox", { name: "Arrive at" }).click();
  await page.getByRole("option", { name: /^X1-KV7-A1/ }).click();
  await snap("warp-ready");

  await dialog.getByRole("button", { name: "Warp" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: "X1-KV7-A1" })).toBeVisible();
  await snap("warping");
});

screenFlow("chart an uncharted waypoint", "chart", async ({ page, snap }) => {
  await serveEntries(page, [...shipAtAsteroid(), ...loadFixture("chart")]);
  await page.goto(`spacetraders/fleet/${SHIP}`);

  const chart = page.getByRole("button", { name: "Chart" });

  await expect(chart).toBeEnabled();
  await snap("uncharted");

  await chart.click();
  await expect(page.getByText(`Charted ${ASTEROID}`)).toBeVisible();
  await snap("charted");

  await page
    .getByRole("region", { name: "Navigation" })
    .getByRole("link", { name: ASTEROID })
    .click();
  await expect(page.getByText(/^Charted by /)).toBeVisible();
  await snap("waypoint");
});

screenFlow("jump gate", "jump-gate", async ({ page, snap }) => {
  await serveEntries(page, [...loadFixture("jump-gate"), ...loadFixture("systems")]);
  await page.goto("spacetraders/systems/X1-DG43/X1-DG43-I58");

  const construction = page.getByRole("region", { name: "Construction" });

  await expect(construction).toContainText("1 of 3 materials delivered");
  await construction.scrollIntoViewIfNeeded();
  await snap("gate");

  await page.goto("spacetraders/galaxy");
  await expect(page.getByRole("row").filter({ hasText: "X1-QZ2" })).toContainText("Via gate");
  await snap("galaxy");
});

screenFlow("contracts", "contracts", async ({ page, snap }) => {
  await page.goto("spacetraders/contracts");
  await expect(page.getByRole("heading", { name: "Contracts" })).toBeVisible();
  await snap("contracts");
});

screenFlow("agents leaderboard", "agents", async ({ page, snap }) => {
  await page.goto("spacetraders/agents");
  await expect(page.getByRole("heading", { name: "Agents" })).toBeVisible();
  await snap("agents");
});

screenFlow("account", "account", async ({ page, snap }) => {
  await page.goto("spacetraders/account");
  await expect(page.getByRole("list", { name: "Saved agents" })).toBeVisible();
  await snap("account");
});
