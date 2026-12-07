import { expect } from "@playwright/test";

import { AGENT_SYMBOL, replayFixtures, test } from "../spacetraders/replay";
import { expectNoHorizontalOverflow, expectTapTargets, THEMES } from "./layout";

const SHIP = `${AGENT_SYMBOL}-1`;

// SpaceTraders from replayed fixtures at 375px: the overview and a ship fit the width, their
// controls full-size.
for (const theme of THEMES) {
  test(`SpaceTraders' overview and ship fit a phone (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await replayFixtures(page, ["status", "my-agent", "contracts", "ship", "market"]);

    await page.goto("spacetraders");

    await expect(page.getByRole("heading", { name: AGENT_SYMBOL, level: 1 })).toBeVisible();

    await expectNoHorizontalOverflow(page, "overview");
    await expectTapTargets(page.getByRole("navigation", { name: "SpaceTraders" }), "sections");

    await page.goto(`spacetraders/fleet/${SHIP}`);

    await expect(page.getByRole("heading", { name: SHIP, level: 1 })).toBeVisible();

    await expectNoHorizontalOverflow(page, "ship");
    await expectTapTargets(page.getByRole("region", { name: "Actions" }), "ship actions");
  });
}
