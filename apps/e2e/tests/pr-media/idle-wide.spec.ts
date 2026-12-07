import { expect, test } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { recordFlow } from "./media";

// A mid-game Save: Levels in Mining, Smithing and combat, Gear to wear, Food, ore and bars.
const SEED = {
  items: {
    "bronze-sword": 1,
    "bronze-helmet": 1,
    "silver-ring": 1,
    "cooked-shrimp": 120,
    "raw-shrimp": 30,
    "copper-ore": 40,
    "tin-ore": 33,
    "bronze-bar": 12,
  },
  xp: { melee: 3000, defence: 2500, stamina: 2800, mining: 5000, smithing: 2000, cooking: 700 },
};

// The Idle RPG on a laptop screen: compact Action cards with locked ones folded, the Active
// Action and the Inventory in a sticky right column, the Combat tab's Fight cards and its
// Equipment flowing down two columns.
test(
  "Idle RPG on a wide screen: folded locked Actions, sticky Activity column, packed Combat",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-wide", { width: 1280, height: 800 });
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await seedSave(page, SEED);

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Smithing/ }).click();
    await page.getByRole("button", { name: "Start Smelt bronze bar" }).click();
    await page.clock.runFor(1500);
    await flow.snap("smithing");

    await page.getByRole("tab", { name: /^Cooking/ }).click();

    await expect(page.getByRole("button", { name: "Start Cook anglerfish" })).toBeVisible();
    await flow.snap("cooking-folded");

    await page.getByRole("tab", { name: /^Combat/ }).click();
    await page.getByRole("button", { name: "Equip Bronze sword" }).click();
    await page.getByRole("button", { name: "Fight Field rat" }).click();
    await page.clock.runFor(1000);
    await flow.snap("combat");

    await page.getByRole("article", { name: "Trinket" }).scrollIntoViewIfNeeded();
    await flow.snap("equipment");

    await flow.finish();
  },
);
