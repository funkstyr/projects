import { expect, test } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import { seedSave } from "./seed-save";

// Melee Level 2 needs 72 XP and a Field rat kill grants 4 Melee XP; with a bronze sword a
// Level 1 player kills one in 2857 ms, eating one cooked shrimp
// (packages/idle-rpg/src/content/mobs.ts, src/combat/fight-math.ts, src/combat/kill-xp.ts).
const ONE_KILL_SHORT = 72 - 4;
const ARMED_RAT_KILL_MS = 2857;
const T0 = new Date("2026-01-01T09:00:00Z");

test("equip a sword, fight a Field rat, level Melee, get its bones, and come back to an Away Summary", async ({
  page,
}) => {
  await seedSave(page, {
    items: { "bronze-sword": 1, "cooked-shrimp": 60 },
    xp: { melee: ONE_KILL_SHORT },
  });

  await page.clock.install({ time: T0 });

  await page.goto("idle");

  await page.getByRole("tab", { name: /^Combat/ }).click();

  const melee = page.getByRole("meter", { name: "Melee level" });

  await expect(melee).toHaveAttribute("aria-valuenow", "1");

  await page.getByRole("button", { name: "Equip Bronze sword" }).click();

  await expect(
    page.getByRole("article", { name: "Main hand" }).getByRole("button", {
      name: "Unequip Bronze sword",
    }),
  ).toBeVisible();

  await page.getByRole("combobox", { name: "Food" }).click();
  await page.getByRole("option", { name: /^Cooked shrimp/ }).click();

  await page.getByRole("button", { name: "Fight Field rat" }).click();

  await expect(
    page.getByRole("progressbar", { name: "Active Action: Fight Field rat" }),
  ).toBeVisible();

  const started = await page.evaluate(() => Date.now());

  await page.clock.runFor(ARMED_RAT_KILL_MS);

  await expect(melee).toHaveAttribute("aria-valuenow", "2");
  await expect(page.getByRole("meter", { name: "Bones in inventory" })).toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  await expect(page.getByRole("meter", { name: "Cooked shrimp in inventory" })).toHaveAttribute(
    "aria-valuenow",
    "59",
  );
  await expectNoSeriousA11yViolations(page, "idle: Combat tab with a Fight and Gear");

  await page.goto("about:blank");
  await page.clock.setSystemTime(started + 2 * 60_000);
  await page.goto("idle");

  const summary = page.getByRole("dialog", { name: "Away Summary" });

  await expect(summary).toBeVisible();
  await expect(summary).toContainText(/−\d+ Cooked shrimp/);
  await expect(summary).toContainText(/\+\d+ Bones/);
});

// With an oak bow a Level 1 player shoots a Field rat dead in 2857 ms, firing two arrows
// (src/combat/fight-math.ts: one per 2.4 s attack), so four bronze arrows last two kills.
const BOW_RAT_KILL_MS = 2857;
const ARROWS = 4;

test("equip a bow, pick arrows, shoot Field rats, and stop out of arrows", async ({ page }) => {
  await seedSave(page, { items: { "oak-bow": 1, "bronze-arrows": ARROWS, "cooked-shrimp": 60 } });

  await page.clock.install({ time: T0 });

  await page.goto("idle");

  await page.getByRole("tab", { name: /^Combat/ }).click();
  await page.getByRole("button", { name: "Equip Oak bow" }).click();

  await page.getByRole("combobox", { name: "Ammunition" }).click();
  await page.getByRole("option", { name: /^Bronze arrows/ }).click();

  await page.getByRole("button", { name: "Fight Field rat" }).click();

  await expect(
    page.getByRole("progressbar", { name: "Active Action: Fight Field rat" }),
  ).toBeVisible();

  await page.clock.runFor(2 * BOW_RAT_KILL_MS + 1000);

  await expect(page.getByRole("status").filter({ hasText: "Out of bronze arrows" })).toBeVisible();
  await expect(page.getByRole("meter", { name: "Bones in inventory" })).toHaveAttribute(
    "aria-valuenow",
    "2",
  );
  await expect(page.getByRole("meter", { name: "Ranged level" })).toBeVisible();
  await expect(page.getByRole("meter", { name: "Bronze arrows in inventory" })).toHaveCount(0);
});
