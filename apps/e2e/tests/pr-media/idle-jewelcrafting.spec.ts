import { expect, test } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { recordFlow } from "./media";

// Gems to cut, and two silver rings and an amulet to wear, seeded before the app loads.
const HELD = { gem: 5, "silver-ring": 2, "silver-amulet": 1 };

// The Idle RPG's Jewelcrafting tab on a phone: the bronze recipes (silver jewellery locked
// until Level 10), a gem cut into the inventory, then two rings and an amulet worn.
test(
  "Idle RPG Jewelcrafting: recipes, gem cut, jewellery worn",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-jewelcrafting");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await seedSave(page, { items: HELD });

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Jewelcrafting/ }).click();

    const start = page.getByRole("button", { name: "Start Cut gem" });

    await expect(start).toBeVisible();
    await flow.snap("recipes");

    await start.click();
    await page.clock.runFor(10_000);
    await expect(page.getByRole("meter", { name: "Cut gem in inventory" })).toBeVisible();
    await flow.snap("gem-cut");

    await page.getByRole("tab", { name: /^Combat/ }).click();
    await page.getByRole("button", { name: "Equip Silver ring in Ring one" }).click();
    await page.getByRole("button", { name: "Equip Silver ring in Ring two" }).click();
    await page.getByRole("button", { name: "Equip Silver amulet" }).click();

    const ringTwo = page.getByRole("article", { name: "Ring two" });

    await expect(ringTwo.getByText("Silver ring")).toBeVisible();
    await ringTwo.scrollIntoViewIfNeeded();
    await flow.snap("jewellery-worn");

    await flow.finish();
  },
);
