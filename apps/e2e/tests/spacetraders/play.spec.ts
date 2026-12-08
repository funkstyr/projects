import { expect } from "@playwright/test";
import { type } from "arktype";

import { expectNoSeriousA11yViolations } from "../a11y";
import type { FixtureEntry } from "./fixture-match";
import {
  AGENT_SYMBOL,
  AGENT_TOKEN,
  fixtureBody,
  replayFixtures,
  serveEntries,
  test,
} from "./replay";
import { waypointEntries } from "./waypoints";

const SHIP = `${AGENT_SYMBOL}-1`;
const DESTINATION = "X1-DG43-BE5F";

const shipResponse = type({ data: { symbol: "string" } });

const navigateResponse = type({
  data: { nav: { status: "string", route: { departureTime: "string" } } },
});

// The ship once the navigate fixture's flight has landed: in orbit at the destination.
function arrivedShip(): FixtureEntry {
  const { nav } = fixtureBody("navigate", navigateResponse).data;

  return {
    method: "GET",
    path: `/my/ships/${SHIP}`,
    status: 200,
    body: {
      data: { ...fixtureBody("ship", shipResponse).data, nav: { ...nav, status: "IN_ORBIT" } },
    },
  };
}

// The fleet list as one ship holding FOOD, docked at the HQ market (the recorded fleet holds none).
function fleetWithFood(): FixtureEntry {
  return {
    method: "GET",
    path: "/my/ships",
    status: 200,
    body: {
      data: [fixtureBody("ship-with-food", shipResponse).data],
      meta: { total: 1, page: 1, limit: 20 },
    },
  };
}

test("connect with an agent token lands on the overview", async ({ page }) => {
  await replayFixtures(page, ["status", "my-agent", "contracts"], { seed: false });

  await page.goto("spacetraders");

  await page.getByLabel("Agent token").fill(AGENT_TOKEN);
  await page.getByRole("button", { name: "Connect" }).click();

  await expect(page.getByRole("heading", { name: AGENT_SYMBOL, level: 1 })).toBeVisible();
  await expect(page.getByText("175,000")).toBeVisible();

  await expectNoSeriousA11yViolations(page, "SpaceTraders overview");
});

test("open a ship, orbit, navigate, see the arrival countdown", async ({ page }) => {
  const { route } = fixtureBody("navigate", navigateResponse).data.nav;

  await page.clock.install({ time: new Date(route.departureTime) });
  await replayFixtures(
    page,
    ["status", "my-agent", "ship", "market", "orbit", "system-waypoints", "navigate", "waypoint"],
    { extra: waypointEntries(DESTINATION) },
  );

  await page.goto(`spacetraders/fleet/${SHIP}`);

  const navigation = page.getByRole("region", { name: "Navigation" });

  await expect(page.getByRole("heading", { name: SHIP, level: 1 })).toBeVisible();
  await expect(navigation.getByText("Docked")).toBeVisible();

  await expectNoSeriousA11yViolations(page, "SpaceTraders ship");

  await page.getByRole("button", { name: "Orbit" }).click();

  await expect(navigation.getByText("In orbit")).toBeVisible();

  await page.getByRole("button", { name: "Navigate" }).click();
  await page.getByRole("combobox", { name: "Destination" }).click();
  const option = page.getByRole("option", { name: `${DESTINATION} (ENGINEERED_ASTEROID)` });

  // The recorded flight's own figures, estimated before it flies.
  await expect(option).toHaveText(/· ~44 fuel · ~46s \(est\.\)$/);
  await option.click();
  await page.getByRole("button", { name: "Go", exact: true }).click();

  await expect(navigation.getByText("In transit")).toBeVisible();
  await expect(navigation.getByText(/^Arrives in /)).toBeVisible();

  // From here the server has the ship in orbit at the destination.
  await serveEntries(page, [arrivedShip()]);

  await page.clock.fastForward("01:00");

  await expect(navigation.getByText("In orbit", { exact: true })).toBeVisible();
  await expect(navigation).toContainText(`At ${DESTINATION}`);
});

test("sell at the market updates credits", async ({ page }) => {
  await replayFixtures(page, ["status", "my-agent", "waypoint", "market", "sell"], {
    extra: [fleetWithFood()],
  });

  await page.goto("spacetraders/systems/X1-DG43/X1-DG43-A1");

  const market = page.getByRole("region", { name: "Market" });

  await expect(market.getByText("Credits: 175,000")).toBeVisible();

  await market.getByRole("button", { name: "Sell 2 FOOD" }).click();

  await expect(market.getByText("Credits: 179,262")).toBeVisible();
});

test("a 401 shows the wiped notice and no toast", async ({ page }) => {
  await replayFixtures(page, ["status", "error-401", "contracts"]);

  await page.goto("spacetraders");

  await expect(
    page.getByRole("alert").filter({ hasText: `Your agent ${AGENT_SYMBOL} was wiped` }),
  ).toHaveText(`Your agent ${AGENT_SYMBOL} was wiped in the last reset.`);
  await expect(page.getByRole("button", { name: "Register a new agent" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Notifications" })).toHaveCount(0);
});

const SECOND_AGENT = "PRJ-FX-SECOND";

const agentResponse = type({ data: { symbol: "string" } });

// my-agent's agent under the second symbol: what /my/agent answers once it is the active one.
function secondAgent(): FixtureEntry {
  const { data } = fixtureBody("my-agent", agentResponse);

  return {
    method: "GET",
    path: "/my/agent",
    status: 200,
    body: { data: { ...data, symbol: SECOND_AGENT } },
  };
}

test("switch to another saved agent on the Account screen", async ({ page }) => {
  await replayFixtures(page, ["status", "my-agent", "contracts"], { otherAgents: [SECOND_AGENT] });

  await page.goto("spacetraders/account");

  const saved = page.getByRole("list", { name: "Saved agents" });

  await expect(
    saved.getByRole("listitem", { name: AGENT_SYMBOL }).getByText("Active"),
  ).toBeVisible();

  await expectNoSeriousA11yViolations(page, "SpaceTraders account");

  // From here /my/agent answers for the second agent's token.
  await serveEntries(page, [secondAgent()]);

  await saved.getByRole("button", { name: `Switch to ${SECOND_AGENT}` }).click();

  await expect(page).toHaveURL(/\/spacetraders$/);
  await expect(page.getByRole("heading", { name: SECOND_AGENT, level: 1 })).toBeVisible();
});
