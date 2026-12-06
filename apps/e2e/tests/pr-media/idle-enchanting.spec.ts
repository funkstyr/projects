import { expect, test } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { recordFlow } from "./media";

// Essences and logs for a few of each bronze Enchanting Action, seeded before the app loads.
const HELD = { essence: 10, "oak-log": 5 };

// The Idle RPG's Enchanting tab on a phone: the bronze recipes (staff and robes locked until
// later Levels), then bronze runes enchanted into the inventory.
test(
  "Idle RPG Enchanting: recipes, runes enchanted",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-enchanting");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await seedSave(page, { items: HELD });

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Enchanting/ }).click();

    const start = page.getByRole("button", { name: "Start Enchant bronze runes" });

    await expect(start).toBeVisible();
    await flow.snap("recipes");

    await start.click();
    await page.clock.runFor(10_000);
    await expect(page.getByRole("meter", { name: "Bronze runes in inventory" })).toBeVisible();
    await flow.snap("runes-enchanted");

    await flow.finish();
  },
);
