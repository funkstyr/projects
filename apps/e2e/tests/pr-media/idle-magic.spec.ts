import { expect, test } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { recordFlow } from "./media";

// An oak staff, bronze runes and Food, seeded before the app loads.
const HELD = { "oak-staff": 1, "bronze-runes": 30, "cooked-shrimp": 20 };

// The Idle RPG's Magic combat on a phone: an oak staff equipped, the Ammunition picker and the
// runes each Mob's kill casts, then a Field rat blasted and runes spent.
test(
  "Idle RPG Magic: staff equipped, runes per kill, runes spent",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-magic");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await seedSave(page, { items: HELD });

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Combat/ }).click();

    const equip = page.getByRole("button", { name: "Equip Oak staff" });

    await equip.scrollIntoViewIfNeeded();
    await equip.click();
    await expect(page.getByRole("button", { name: "Unequip Oak staff" })).toBeVisible();

    const ammunition = page.getByRole("combobox", { name: "Ammunition" });

    await ammunition.scrollIntoViewIfNeeded();
    await expect(ammunition).toBeVisible();
    await expect(page.getByRole("meter", { name: "Magic level" })).toBeVisible();

    const rat = page.getByRole("article", { name: "Field rat" });

    await expect(rat.getByText("2 × Bronze runes per kill")).toBeVisible();
    await flow.snap("ammunition");

    await rat.getByRole("button", { name: "Fight Field rat" }).click();
    await page.clock.runFor(10_000);

    await expect(page.getByRole("meter", { name: "Bronze runes in inventory" })).toHaveAttribute(
      "aria-valuenow",
      "24",
    );
    await flow.snap("runes-spent");

    await flow.finish();
  },
);
