import { expect, test } from "@playwright/test";

import { seedSave } from "./seed-save";

test.use({ viewport: { width: 1280, height: 800 } });

// On a wide screen the Active Action and the Inventory share a sticky right column, and the
// Skills a sticky left one, so all three stay on screen while a long tab scrolls.
test("the Active Action, the Inventory and the Skills stay on screen while Combat scrolls", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });

  await seedSave(page, { items: { "cooked-shrimp": 60, "copper-ore": 5 } });

  await page.goto("idle");

  await page.getByRole("tab", { name: /^Combat/ }).click();
  await page.getByRole("button", { name: "Fight Field rat" }).click();

  // The last Equipment Slot sits well below the fold.
  await page.getByRole("article", { name: "Trinket" }).scrollIntoViewIfNeeded();

  await expect(
    page.getByRole("progressbar", { name: "Active Action: Fight Field rat" }),
  ).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Inventory" })).toBeInViewport();
  await expect(page.getByRole("meter", { name: "Copper ore in inventory" })).toBeInViewport();
  await expect(page.getByRole("tab", { name: /^Mining/ })).toBeInViewport();

  // The phone's jump to the Inventory has nothing to do here.
  await expect(page.getByRole("button", { name: "Inventory" })).toBeHidden();
});

// A locked Action past the next unlock folds to one line, keeping its Start and Level.
test("locked Actions past the next unlock fold to one line", async ({ page }) => {
  await page.goto("idle");

  await page.getByRole("tab", { name: /^Cooking/ }).click();

  const card = (name: string) =>
    page.locator("[data-slot=card]").filter({ has: page.getByRole("button", { name }) });

  // The next unlock shows its recipe; the one after shows only its name and Level.
  await expect(card("Start Cook sardine")).toContainText("Raw sardine");
  await expect(card("Start Cook trout")).not.toContainText("Raw trout");
  await expect(page.getByRole("button", { name: "Start Cook trout" })).toHaveAccessibleDescription(
    "Locked until Level 15",
  );
});
