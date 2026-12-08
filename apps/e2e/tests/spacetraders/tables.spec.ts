import { expect } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import { AGENT_SYMBOL, replayFixtures, test } from "./replay";

// The recorded system: 94 waypoints over five pages, 7 planets and 11 moons among them.
test("filter waypoints by two types, reload to the same filter, then clear it", async ({
  page,
}) => {
  await replayFixtures(page, ["status", "my-agent", "my-ships", "system-waypoints"]);

  await page.goto("spacetraders/systems/X1-DG43");

  const count = page.getByRole("status").filter({ hasText: / of 94$/ });
  const types = page.getByRole("group", { name: "Type" });

  await expect(count).toHaveText("94 of 94");
  await expect(page.getByText("Page 1 of 5")).toBeVisible();

  await types.getByRole("button", { name: "PLANET 7" }).click();
  await types.getByRole("button", { name: "MOON 11" }).click();

  await expect(count).toHaveText("18 of 94");
  await expect(page).toHaveURL(/[?&]wp\.type=PLANET(%2C|,)MOON(&|$)/);
  await expect(page.getByText(/^Page \d+ of \d+$/)).toHaveCount(0);

  await expectNoSeriousA11yViolations(page, "SpaceTraders system, filtered");

  await page.reload();

  await expect(count).toHaveText("18 of 94");
  await expect(types.getByRole("button", { name: "PLANET 7" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("button", { name: "Remove Type: MOON" })).toBeVisible();

  await page.getByRole("button", { name: "Clear all" }).click();

  await expect(count).toHaveText("94 of 94");
  await expect(page).not.toHaveURL(/wp\.type/);
});

test("a fleet search narrows the table and survives opening a ship and coming Back", async ({
  page,
}) => {
  await replayFixtures(page, ["status", "my-agent", "my-ships", "ship", "market", "waypoint"]);

  await page.goto("spacetraders/fleet");

  const table = page.getByRole("table");
  const search = page.getByRole("searchbox", { name: "Search ships" });

  await expect(table.getByRole("link", { name: `${AGENT_SYMBOL}-2` })).toBeVisible();

  await search.fill("command");

  await expect(page).toHaveURL(/[?&]fleet\.q=command(&|$)/);
  await expect(table.getByRole("link", { name: `${AGENT_SYMBOL}-2` })).toHaveCount(0);

  await table.getByRole("link", { name: `${AGENT_SYMBOL}-1` }).click();

  await expect(page.getByRole("heading", { name: `${AGENT_SYMBOL}-1`, level: 1 })).toBeVisible();

  await page.goBack();

  await expect(search).toHaveValue("command");
  await expect(page.getByRole("status").filter({ hasText: / of 2$/ })).toHaveText("1 of 2");
  await expect(table.getByRole("link", { name: `${AGENT_SYMBOL}-2` })).toHaveCount(0);
});
