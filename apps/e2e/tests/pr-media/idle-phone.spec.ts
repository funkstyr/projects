import { expect, test } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { recordFlow } from "./media";

// A mid-game Save: Levels in Mining, Smithing and combat, Gear to wear, Food and ore.
const SEED = {
  items: {
    "bronze-sword": 1,
    "bronze-helmet": 1,
    "bronze-shield": 1,
    "silver-ring": 1,
    "cooked-shrimp": 120,
    "copper-ore": 40,
    "tin-ore": 33,
    "bronze-bar": 12,
  },
  xp: { melee: 3000, defence: 2500, stamina: 2800, mining: 5000, smithing: 2000 },
};

// The Idle RPG on a phone: the Skills in one sideways row, the Active Action docked at the
// bottom, input counts on each recipe, the Combat tab's packed Level meters and Area row, the
// empty Equipment Slots as half-width tiles, and the Inventory button's jump.
test(
  "Idle RPG on a phone: docked Active Action, one-row tabs, packed Equipment",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-phone");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await seedSave(page, SEED);

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Smithing/ }).click();
    await page.getByRole("button", { name: "Start Smelt bronze bar" }).click();
    await page.clock.runFor(1500);

    await expect(page.getByText("(40 held)")).toBeVisible();
    await flow.snap("smithing-docked");

    await page.getByRole("tab", { name: /^Combat/ }).click();
    await page.getByRole("button", { name: "Equip Bronze sword" }).click();
    await page.getByRole("button", { name: "Equip Bronze helmet" }).click();
    await page.getByRole("button", { name: "Fight Field rat" }).click();
    await page.clock.runFor(1000);

    await expect(
      page.getByRole("progressbar", { name: "Active Action: Fight Field rat" }),
    ).toBeVisible();
    await flow.snap("combat");

    // The empty slots' half-width tiles, centred on the screen.
    await page.getByRole("article", { name: "Wrists" }).evaluate((tile) => {
      tile.scrollIntoView({ block: "center" });
    });
    await flow.snap("equipment");

    await page.getByRole("button", { name: "Inventory" }).click();

    await expect(page.getByRole("heading", { name: "Inventory" })).toBeInViewport();
    await flow.snap("inventory");

    await flow.finish();
  },
);
