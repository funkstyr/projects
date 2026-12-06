import { expect } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { expectNoHorizontalOverflow, expectTapTargets, testInEachTheme } from "./layout";

const SLOTS = [
  "Main hand",
  "Off hand",
  "Head",
  "Shoulders",
  "Chest",
  "Wrists",
  "Legs",
  "Boots",
  "Neck",
  "Ring one",
  "Ring two",
  "Trinket",
];

testInEachTheme(
  "the Idle RPG's 12 Equipment Slot cards fit a phone with full-size controls",
  async (page) => {
    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    // Held pieces give some cards Equip buttons, one refused (an iron dagger needs Melee 15);
    // a ring shows in both ring cards.
    await seedSave(page, {
      items: {
        "bronze-boots": 1,
        "bronze-shoulders": 1,
        "bronze-dagger": 1,
        "iron-dagger": 1,
        "silver-ring": 1,
        "silver-amulet": 1,
      },
    });

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Combat/ }).click();
    await page.getByRole("button", { name: "Equip Bronze boots" }).click();

    await expect(page.getByRole("button", { name: "Unequip Bronze boots" })).toBeVisible();

    await expect(page.getByRole("button", { name: "Equip Silver ring in Ring one" })).toBeVisible();

    await expect(page.getByRole("button", { name: "Equip Silver ring in Ring two" })).toBeVisible();

    for (const name of SLOTS) {
      await expect(page.getByRole("article", { name })).toBeVisible();
    }

    await expect(
      page.getByRole("button", { name: "Equip Iron dagger" }),
    ).toHaveAccessibleDescription("Needs Melee 15");

    await expectNoHorizontalOverflow(page, "Equipment");
    await expectTapTargets(page.getByRole("main"), "Equipment");
  },
);
