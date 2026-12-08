import { expect } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import { test } from "./replay";
import {
  FOOD_PROFIT_PER_UNIT,
  HQ_MARKET,
  MARKET_TO_VISIT,
  OTHER_MARKET,
  visitTwoMarkets,
} from "./two-markets";

// Two markets seen, then Trade routes: buy FOOD at HQ, sell it at the other market, sized for the
// first ship's 40 free cargo.
test("markets a ship has seen make a ranked trade route", async ({ page }) => {
  await visitTwoMarkets(page);

  await page
    .getByRole("navigation", { name: "SpaceTraders" })
    .getByRole("link", { name: "Trade" })
    .click();

  await expect(page.getByRole("heading", { name: "Trade routes", level: 1 })).toBeVisible();

  const route = page.getByRole("row").filter({ hasText: "FOOD" }).first();

  await expect(route.getByRole("link", { name: HQ_MARKET })).toBeVisible();
  await expect(route.getByRole("link", { name: OTHER_MARKET })).toBeVisible();
  await expect(route).toContainText((40 * FOOD_PROFIT_PER_UNIT).toLocaleString("en-US"));

  // The first ship is docked at HQ, the route's buying market: nothing to send it to.
  await expect(route.getByRole("button", { name: "Send ship" })).toBeDisabled();
  await expect(route).toContainText("Already there");

  // Below the routes: a marketplace whose public trade list names FOOD, its prices never seen.
  const toVisit = page.getByRole("region", { name: "Markets to visit" });

  await expect(toVisit.getByRole("link", { name: MARKET_TO_VISIT })).toBeVisible();
  await expect(toVisit).toContainText("Trades FOOD");

  await expectNoSeriousA11yViolations(page, "SpaceTraders trade routes");

  await page.reload();

  await expect(route.getByRole("link", { name: OTHER_MARKET })).toBeVisible();
});
