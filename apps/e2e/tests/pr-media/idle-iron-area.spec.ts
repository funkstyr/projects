import { expect, test } from "@playwright/test";

import { seedSave } from "../idle-rpg/seed-save";
import { recordFlow } from "./media";

// XP for Level 15 (packages/idle-rpg/src/progression/xp-curve.ts): the iron Tier's first Level,
// where the Cave spider can be fought.
const LEVEL_15_XP = 14_435;

// The Idle RPG's Areas on a phone: a Level 15 fighter opens the Iron Area, sees the Cave troll
// refused as Too strong, then fights a Cave spider.
test(
  "Idle RPG Areas: the Iron Area, a Cave spider fought",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-iron-area");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await seedSave(page, {
      items: { "cooked-shrimp": 40 },
      xp: { melee: LEVEL_15_XP, defence: LEVEL_15_XP, stamina: LEVEL_15_XP },
    });

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Combat/ }).click();
    await page.getByRole("tab", { name: "Iron" }).click();

    const troll = page.getByRole("article", { name: "Cave troll" });

    await expect(page.getByRole("article", { name: "Cave spider" })).toBeVisible();
    await expect(troll.getByText("Too strong")).toBeVisible();
    await page.getByRole("tab", { name: "Iron" }).scrollIntoViewIfNeeded();
    await flow.snap("iron-area");

    await page.getByRole("button", { name: "Fight Cave spider" }).click();
    await page.clock.runFor(30_000);
    await expect(
      page.getByRole("progressbar", { name: "Active Action: Fight Cave spider" }),
    ).toBeVisible();
    await expect(page.getByRole("meter", { name: "Bones in inventory" })).toBeVisible();
    await flow.snap("cave-spider-fought");

    await flow.finish();
  },
);
