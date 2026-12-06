import { expect, test } from "@playwright/test";

import { recordFlow } from "./media";

// Catching and cooking shrimp take 3 s each; a novice kills a Field rat in about 6.7 s,
// eating one cooked shrimp (packages/idle-rpg/src/content, src/combat/fight-math.ts).
const SHRIMP_MS = 3000;
const SHRIMP = 6;
const RAT_KILL_MS = 6667;

// The Idle RPG's first Fight on a phone: cook some shrimp, open Combat, fight a Field rat
// until the Melee level rises, then run out of shrimp.
test(
  "Idle RPG Combat: Food, a Fight and its end",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "idle-combat");
    const { page } = flow;

    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

    await page.goto("idle");

    await page.getByRole("tab", { name: /^Fishing/ }).click();
    await page.getByRole("button", { name: "Start Catch shrimp" }).click();
    await page.clock.runFor(SHRIMP * SHRIMP_MS);

    await page.getByRole("tab", { name: /^Cooking/ }).click();
    await page.getByRole("button", { name: "Start Cook shrimp" }).click();
    await page.clock.runFor(SHRIMP * SHRIMP_MS);

    await page.getByRole("tab", { name: /^Combat/ }).click();
    await expect(page.getByRole("meter", { name: "Melee level" })).toBeVisible();
    await flow.snap("combat-tab");

    await page.getByRole("button", { name: "Fight Field rat" }).click();
    await expect(
      page.getByRole("progressbar", { name: "Active Action: Fight Field rat" }),
    ).toBeVisible();
    await page.clock.runFor(2 * RAT_KILL_MS);
    await flow.snap("fighting");

    await page.clock.runFor(SHRIMP * RAT_KILL_MS);
    await expect(page.getByText("Out of cooked shrimp.")).toBeVisible();
    await flow.snap("out-of-food");

    await flow.finish();
  },
);
