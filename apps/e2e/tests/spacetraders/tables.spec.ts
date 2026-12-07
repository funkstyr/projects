import { expect } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import { replayFixtures, test } from "./replay";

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

test("a fleet search narrows the table and Back restores it", async ({ page }) => {
  await replayFixtures(page, ["status", "my-agent", "my-ships"]);

  await page.goto("spacetraders/fleet");

  const table = page.getByRole("table");

  await expect(table.getByRole("link", { name: /-1$/ })).toBeVisible();

  const shipCount = await table.getByRole("row").count();

  await page.getByRole("button", { name: /^SATELLITE \d+$/ }).click();

  await expect(page).toHaveURL(/fleet\.role=SATELLITE/);
  await expect(table.getByRole("link", { name: /-1$/ })).toHaveCount(0);

  await page.goBack();

  await expect(page).not.toHaveURL(/fleet\.role/);
  await expect(table.getByRole("row")).toHaveCount(shipCount);
});
