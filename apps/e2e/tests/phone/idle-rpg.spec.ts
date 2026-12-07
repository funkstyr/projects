import { expect } from "@playwright/test";

import {
  expectInBottom,
  expectNoHorizontalOverflow,
  expectTapTargets,
  testInEachTheme,
} from "./layout";

testInEachTheme("the Idle RPG Action grid fits a phone with full-size controls", async (page) => {
  await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });
  await page.goto("idle");

  await page.getByRole("tab", { name: "Woodcutting" }).click();
  await page.getByRole("button", { name: "Start Chop oak" }).click();

  const progress = page.getByRole("progressbar", { name: "Active Action: Chop oak" });

  await expect(progress).toBeVisible();

  // The Active Action docks in thumb reach and stays there while the Actions scroll under it.
  await expectInBottom(progress, 120, "the Active Action");
  await page.getByRole("button", { name: "Start Chop starwood" }).scrollIntoViewIfNeeded();
  await expectInBottom(progress, 120, "the Active Action, scrolled");

  // Every tree above Level 1 is locked; its Start stays focusable and names the Level.
  const starwood = page.getByRole("button", { name: "Start Chop starwood" });

  await starwood.focus();

  await expect(starwood).toBeFocused();
  await expect(starwood).toHaveAttribute("aria-disabled", "true");
  await expect(starwood).toHaveAccessibleDescription("Locked until Level 90");

  // Beside it, Inventory jumps to the Inventory, which a phone lays out last.
  await page.getByRole("button", { name: "Inventory" }).click();

  await expect(page.getByRole("heading", { name: "Inventory" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Inventory" })).toBeInViewport();

  await expectNoHorizontalOverflow(page, "Woodcutting with an Active Action");
  await expectTapTargets(page.getByRole("main"), "Woodcutting with an Active Action");

  // Smithing has refusals ("Not enough …") and a second row of tabs.
  await page.getByRole("tab", { name: "Smithing" }).click();

  await expect(page.getByText(/^Not enough /).first()).toBeVisible();

  await expectNoHorizontalOverflow(page, "Smithing");
  await expectTapTargets(page.getByRole("main"), "Smithing");
});
