import { expect } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import { replayFixtures, test } from "./replay";

const GALAXY_FIXTURES = [
  "status",
  "my-agent",
  "contracts",
  "my-ships",
  "systems",
  "system-waypoints",
];

// The Galaxy from the nav: the HQ system (where the ships are) is known as the agent loads; a
// look-up adds a neighbour with its distance, a mistyped symbol says so; the map draws both and a
// mark opens its system; the list survives a reload.
test("the Galaxy lists known systems and looks one up", async ({ page }) => {
  await replayFixtures(page, GALAXY_FIXTURES);

  await page.goto("spacetraders");
  await page
    .getByRole("navigation", { name: "SpaceTraders" })
    .getByRole("link", { name: "Galaxy" })
    .click();

  await expect(page.getByRole("heading", { name: "Galaxy", level: 1 })).toBeVisible();

  const hq = page.getByRole("row").filter({ hasText: "X1-DG43" });

  await expect(hq).toContainText("ORANGE_STAR");
  await expect(hq).toContainText("HQ, Ship");

  const lookUp = page.locator("form").filter({ hasText: "System symbol" });
  const symbol = lookUp.getByRole("textbox", { name: "System symbol" });

  await symbol.fill("X1-NOPE");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(lookUp.getByRole("alert")).toHaveText("No system X1-NOPE.");

  await symbol.fill("x1-kv7");
  await page.getByRole("button", { name: "Look up" }).click();

  const neighbour = page.getByRole("row").filter({ hasText: "X1-KV7" });

  await expect(neighbour).toContainText("500");
  await expect(neighbour).toContainText("Looked up");

  const map = page.getByRole("figure", { name: "Galaxy map" });

  await expect(map.getByRole("list", { name: "Legend" })).toContainText("Known systems (2)");
  await expect(map.getByRole("list", { name: "Legend" })).toContainText("HQ (X1-DG43)");

  await expectNoSeriousA11yViolations(page, "SpaceTraders galaxy");

  // The systems are drawn first, in the table's order: the second mark is X1-KV7.
  // The chart takes the click on its scene (the marks don't take pointer events), so press
  // where the mark is drawn.
  const mark = await map.locator("svg circle").nth(1).boundingBox();

  expect(mark).not.toBeNull();
  await page.mouse.click(
    (mark?.x ?? 0) + (mark?.width ?? 0) / 2,
    (mark?.y ?? 0) + (mark?.height ?? 0) / 2,
  );
  await expect(page).toHaveURL(/\/spacetraders\/systems\/X1-KV7$/);
  await expect(page.getByRole("heading", { name: "X1-KV7", level: 1 })).toBeVisible();
  await page.goBack();

  await page.reload();
  await expect(neighbour).toContainText("Looked up");

  await neighbour.getByRole("link", { name: "X1-KV7" }).click();
  await expect(page).toHaveURL(/\/spacetraders\/systems\/X1-KV7$/);
  await expect(page.getByRole("heading", { name: "X1-KV7", level: 1 })).toBeVisible();
});
