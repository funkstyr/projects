import { expect, test } from "@playwright/test";

import { recordFlow } from "./media";

// The Idle RPG's seven Areas on a phone: the Area tabs wrapped under Combat, then the
// Starmetal Area's Mobs, every one Too strong for a new player.
test(
  "Idle RPG Areas: all seven, Starmetal's Mobs",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-areas");
    const { page } = flow;

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Combat/ }).click();

    const areas = page.getByRole("tablist", { name: "Areas" });

    await areas.scrollIntoViewIfNeeded();
    await expect(areas.getByRole("tab")).toHaveCount(7);
    await flow.snap("area-tabs");

    await areas.getByRole("tab", { name: "Starmetal" }).click();
    await expect(page.getByRole("article", { name: "Star wisp" })).toBeVisible();
    await areas.scrollIntoViewIfNeeded();
    await flow.snap("starmetal-area");

    await flow.finish();
  },
);
