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

// The waypoints table at 375px: its search, filter chips (wrapping), active-filter chips and
// pager fit the width with 44px targets.
test("SpaceTraders' table filters and pager fit a phone", async ({ page }) => {
  await replayFixtures(page, ["status", "my-agent", "my-ships", "system-waypoints"]);

  await page.goto("spacetraders/systems/X1-DG43");

  const types = page.getByRole("group", { name: "Type" });

  await expect(page.getByText("Page 1 of 5")).toBeVisible();

  await types.getByRole("button", { name: "ASTEROID 64" }).click();

  await expect(page.getByRole("button", { name: "Remove Type: ASTEROID" })).toBeVisible();
  await expect(page.getByText("Page 1 of 4")).toBeVisible();

  await expectNoHorizontalOverflow(page, "system with filters");
  // Scoped to each control's parent: expectTapTargets measures the controls inside its scope.
  await expectTapTargets(
    page.getByRole("searchbox", { name: "Search waypoints" }).locator(".."),
    "search",
  );
  await expectTapTargets(types, "type chips");
  await expectTapTargets(page.getByRole("group", { name: "Trait" }), "trait chips");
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
