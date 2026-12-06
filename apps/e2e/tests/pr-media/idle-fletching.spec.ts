import { expect, test } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { recordFlow } from "./media";

// Bars, logs and hides for a few of each bronze Fletching Action, seeded before the app loads.
const HELD = { "bronze-bar": 5, "oak-log": 10, hide: 6 };

// The Idle RPG's Fletching tab on a phone: the bronze recipes (bow and leathers locked until
// later Levels), then bronze arrows fletched into the inventory.
test(
  "Idle RPG Fletching: recipes, arrows fletched",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-fletching");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await seedSave(page, { items: HELD });

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Fletching/ }).click();

    const start = page.getByRole("button", { name: "Start Fletch bronze arrows" });

    await expect(start).toBeVisible();
    await flow.snap("recipes");

    await start.click();
    await page.clock.runFor(10_000);
    await expect(page.getByRole("meter", { name: "Bronze arrows in inventory" })).toBeVisible();
    await flow.snap("arrows-fletched");

    await flow.finish();
  },
);
