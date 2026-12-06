import { expect, test } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { recordFlow } from "./media";

// A Save holding a few smithed pieces, seeded before the app loads.
const HELD = {
  "bronze-sword": 1,
  "iron-sword": 1,
  "bronze-helmet": 1,
  "bronze-boots": 1,
  "cooked-shrimp": 20,
};

// The Idle RPG's Equipment on a phone: the 12 slots with held Gear (the iron sword refused,
// needing Melee 15), then a bronze sword, helmet and boots worn and a Field rat killed faster.
test(
  "Idle RPG Equipment: slots, a refusal, Gear worn",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-equipment");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await seedSave(page, { items: HELD });

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Combat/ }).click();

    const rat = page.getByRole("article", { name: "Field rat" });

    await expect(rat.getByText("6.7 s")).toBeVisible();

    const mainHand = page.getByRole("article", { name: "Main hand" });

    await mainHand.scrollIntoViewIfNeeded();
    await expect(mainHand.getByText("Needs Melee 15")).toBeVisible();
    await flow.snap("slots");

    await page.getByRole("button", { name: "Equip Bronze sword" }).click();
    await page.getByRole("button", { name: "Equip Bronze helmet" }).click();
    await expect(page.getByRole("button", { name: "Unequip Bronze sword" })).toBeVisible();

    const boots = page.getByRole("button", { name: "Equip Bronze boots" });

    await boots.scrollIntoViewIfNeeded();
    await boots.click();
    await expect(page.getByRole("button", { name: "Unequip Bronze boots" })).toBeVisible();
    await flow.snap("equipped");

    await rat.scrollIntoViewIfNeeded();
    await expect(rat.getByText("2.9 s")).toBeVisible();
    await flow.snap("faster-kill");

    await flow.finish();
  },
);
