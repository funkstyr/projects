import { expect, test } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { recordFlow } from "./media";

// An oak bow, bronze arrows and Food, seeded before the app loads.
const HELD = { "oak-bow": 1, "bronze-arrows": 30, "cooked-shrimp": 20 };

// The Idle RPG's Ranged combat on a phone: an oak bow equipped, the Ammunition picker and the
// arrows each Mob's kill fires, then a Field rat shot and arrows spent.
test(
  "Idle RPG Ranged: bow equipped, arrows per kill, arrows spent",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-ranged");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await seedSave(page, { items: HELD });

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Combat/ }).click();

    const equip = page.getByRole("button", { name: "Equip Oak bow" });

    await equip.scrollIntoViewIfNeeded();
    await equip.click();
    await expect(page.getByRole("button", { name: "Unequip Oak bow" })).toBeVisible();

    const ammunition = page.getByRole("combobox", { name: "Ammunition" });

    await ammunition.scrollIntoViewIfNeeded();
    await expect(ammunition).toBeVisible();
    await expect(page.getByRole("meter", { name: "Ranged level" })).toBeVisible();

    const rat = page.getByRole("article", { name: "Field rat" });

    await expect(rat.getByText("2 × Bronze arrows per kill")).toBeVisible();
    await flow.snap("ammunition");

    await rat.getByRole("button", { name: "Fight Field rat" }).click();
    await page.clock.runFor(10_000);

    await expect(page.getByRole("meter", { name: "Bronze arrows in inventory" })).toHaveAttribute(
      "aria-valuenow",
      "24",
    );
    await flow.snap("arrows-spent");

    await flow.finish();
  },
);
