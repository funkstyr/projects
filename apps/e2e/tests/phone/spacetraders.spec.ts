import { expect } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import {
  ASTEROID,
  JUMP_TIME,
  shipAtAsteroid,
  shipAtGate,
  SURVEY_TIME,
} from "../spacetraders/asteroid";
import { AGENT_SYMBOL, replayFixtures, test } from "../spacetraders/replay";
import { OTHER_MARKET, visitTwoMarkets } from "../spacetraders/two-markets";
import { expectNoHorizontalOverflow, expectTapTargets, THEMES } from "./layout";

const SHIP = `${AGENT_SYMBOL}-1`;

// SpaceTraders from replayed fixtures at 375px: the overview and a ship fit the width, their
// controls full-size.
for (const theme of THEMES) {
  test(`SpaceTraders' overview and ship fit a phone (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await replayFixtures(page, ["status", "my-agent", "contracts", "ship", "market", "waypoint"]);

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

// The navigate dialog at a jump gate, at 375px: its destination and jump pickers and buttons fit
// the width, full-size.
for (const theme of THEMES) {
  test(`SpaceTraders' jump dialog fits a phone (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.clock.install({ time: JUMP_TIME });
    await replayFixtures(page, ["status", "my-agent", "jump-gate", "system-waypoints"], {
      extra: shipAtGate(),
    });

    await page.goto(`spacetraders/fleet/${SHIP}`);
    await page.getByRole("button", { name: "Navigate" }).click();

    const jump = page.getByRole("dialog").getByRole("region", { name: "Jump" });

    await expect(jump.getByRole("combobox", { name: "Jump to" })).toBeVisible();

    await expectNoHorizontalOverflow(page, "jump dialog");
    await expectTapTargets(jump, "jump controls");
    await expectNoSeriousA11yViolations(page, `SpaceTraders jump dialog (${theme})`);
  });
}

// The Galaxy at 375px: the look-up and the systems table fit the width, the look-up full-size.
for (const theme of THEMES) {
  test(`SpaceTraders' galaxy fits a phone (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await replayFixtures(page, ["status", "my-agent", "my-ships", "systems"]);

    await page.goto("spacetraders/galaxy");

    await expect(page.getByRole("link", { name: "X1-DG43" })).toBeVisible();

    await expectNoHorizontalOverflow(page, "galaxy");
    await expectTapTargets(page.locator("form").filter({ hasText: "System symbol" }), "look-up");
    await expectNoSeriousA11yViolations(page, `SpaceTraders galaxy (${theme})`);
  });
}

// The waypoints table at 375px: its search, one Filters button (the Type and Trait chips are in its
// sheet, not ahead of the rows), active-filter chips and pager fit the width with 44px targets.
test("SpaceTraders' table filters and pager fit a phone", async ({ page }) => {
  await replayFixtures(page, ["status", "my-agent", "my-ships", "system-waypoints"]);

  await page.goto("spacetraders/systems/X1-DG43");

  await expect(page.getByText("Page 1 of 5")).toBeVisible();

  // No chips on the page itself: the rows follow the search box and the Filters button.
  await expect(page.getByRole("group", { name: "Trait" })).toBeHidden();

  const filters = page.getByRole("button", { name: "Filters" });

  await filters.click();

  const sheet = page.getByRole("dialog", { name: "Filters" });
  const types = sheet.getByRole("group", { name: "Type" });

  await types.getByRole("button", { name: "ASTEROID 64" }).click();

  await expectTapTargets(types, "type chips");
  await expectTapTargets(sheet.getByRole("group", { name: "Trait" }), "trait chips");

  await sheet.getByRole("button", { name: "Show 64 waypoints" }).click();

  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Filters, 1 on" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Type: ASTEROID" })).toBeVisible();
  await expect(page.getByText("Page 1 of 4")).toBeVisible();

  await expectNoHorizontalOverflow(page, "system with filters");
  // Scoped to each control's parent: expectTapTargets measures the controls inside its scope.
  await expectTapTargets(
    page.getByRole("searchbox", { name: "Search waypoints" }).locator(".."),
    "search",
  );
  await expectTapTargets(
    page.getByRole("button", { name: "Filters, 1 on" }).locator(".."),
    "filters",
  );
  await expectTapTargets(
    page.getByRole("button", { name: "Clear all" }).locator(".."),
    "active filters",
  );
  await expectTapTargets(page.getByRole("navigation", { name: "Pages" }), "pager");
});

// The sections are one sideways-scrolling row: the space between each pair of labels is the same.
// (A short label like "Fleet" is narrower than the 44px touch minimum: the link pads it evenly.)
test("SpaceTraders' sections are evenly spaced on a 390px phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await replayFixtures(page, ["status", "my-agent", "contracts"]);

  await page.goto("spacetraders");

  const nav = page.getByRole("navigation", { name: "SpaceTraders" });

  await expect(nav.getByRole("link", { name: "System" })).toBeVisible();

  // Each label's text extent, not its link's box.
  const labels = await nav.getByRole("link").evaluateAll((links) =>
    links.map((link) => {
      const range = document.createRange();

      range.selectNodeContents(link);

      const { left, right } = range.getBoundingClientRect();

      return { left, right };
    }),
  );

  const gaps = labels.slice(1).map((label, i) => label.left - (labels[i]?.right ?? 0));

  for (const gap of gaps) {
    expect(Math.abs(gap - (gaps[0] ?? 0)), `gaps ${gaps.join(", ")}`).toBeLessThanOrEqual(1);
  }

  await expectTapTargets(nav, "sections");
});

// The Trade routes screen at 375px: the ship picker, search, Filters and the route cards fit the
// width with 44px targets.
for (const theme of THEMES) {
  test(`SpaceTraders' trade routes fit a phone (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await visitTwoMarkets(page);

    await page.goto("spacetraders/trade");

    await expect(page.getByRole("link", { name: OTHER_MARKET }).first()).toBeVisible();

    await expectNoHorizontalOverflow(page, "trade routes");
    await expectTapTargets(
      page.getByRole("combobox", { name: "Ship for the trip" }).locator(".."),
      "ship picker",
    );
    await expectTapTargets(
      page.getByRole("searchbox", { name: "Search routes" }).locator(".."),
      "search",
    );
    await expectTapTargets(page.getByRole("button", { name: "Filters" }).locator(".."), "filters");
  });
}

// A ship's surveys at 375px: each a waypoint link (44px on a phone), its size, deposits and time
// left, wrapping within the width.
for (const theme of THEMES) {
  test(`SpaceTraders' survey list fits a phone (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.clock.install({ time: SURVEY_TIME });
    await replayFixtures(page, ["status", "my-agent", "survey"], { extra: shipAtAsteroid() });

    await page.goto(`spacetraders/fleet/${SHIP}`);

    await page.getByRole("button", { name: "Survey" }).click();

    const surveys = page.getByRole("region", { name: "Surveys" });

    await expect(surveys.getByRole("listitem")).toHaveCount(2);
    await expect(surveys.getByRole("link", { name: ASTEROID }).first()).toBeVisible();

    await expectNoHorizontalOverflow(page, "survey list");
    await expectTapTargets(surveys, "survey list");
  });
}
