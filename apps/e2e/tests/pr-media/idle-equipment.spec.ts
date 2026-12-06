import { expect, test } from "@playwright/test";

import { recordFlow } from "./media";

// A Save holding a few smithed pieces, written as unsealed rows before the app loads: with no
// seal yet, the store trusts valid rows and seals them (packages/idle-rpg/src/store).
const HELD = { "bronze-sword": 1, "iron-sword": 1, "bronze-helmet": 1, "cooked-shrimp": 20 };

function itemRows(items: Record<string, number>): string {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(items).map(([id, count]) => [
        `s:${id}`,
        { versionKey: crypto.randomUUID(), data: { id, count } },
      ]),
    ),
  );
}

// The Idle RPG's Equipment on a phone: empty slots with held Gear (the iron sword refused,
// needing Melee 15), then a bronze sword and helmet worn and a Field rat killed faster.
test(
  "Idle RPG Equipment: slots, a refusal, Gear worn",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-equipment");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await page.addInitScript((rows) => {
      localStorage.setItem("idle-rpg:items", rows);
    }, itemRows(HELD));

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
    await flow.snap("equipped");

    await rat.scrollIntoViewIfNeeded();
    await expect(rat.getByText("2.9 s")).toBeVisible();
    await flow.snap("faster-kill");

    await flow.finish();
  },
);
