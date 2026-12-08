import { expect } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import { replayFixtures, test } from "./replay";

const GATE = "X1-DG43-I58";

// The recorded system's jump gate, under construction (hand-built jump-gate fixture): its two
// connections linked, its materials' progress; the connected systems then in the Galaxy as Via gate.
test("a jump gate lists its connections and construction, and the Galaxy knows them", async ({
  page,
}) => {
  await replayFixtures(page, ["status", "my-agent", "my-ships", "jump-gate", "systems"]);

  await page.goto(`spacetraders/systems/X1-DG43/${GATE}`);

  await expect(page.getByRole("heading", { name: GATE, level: 1 })).toBeVisible();

  const connections = page.getByRole("list", { name: "Connections" });

  await expect(connections.getByRole("link")).toHaveText(["X1-KV7", "X1-QZ2"]);

  const construction = page.getByRole("region", { name: "Construction" });

  await expect(construction).toContainText("1 of 3 materials delivered");
  await expect(construction.getByRole("meter", { name: "FAB_MATS" })).toBeVisible();

  await expectNoSeriousA11yViolations(page, "SpaceTraders jump gate");

  await page
    .getByRole("navigation", { name: "SpaceTraders" })
    .getByRole("link", { name: "Galaxy" })
    .click();

  await expect(page.getByRole("row").filter({ hasText: "X1-QZ2" })).toContainText("Via gate");
  await expect(page.getByRole("row").filter({ hasText: "X1-KV7" })).toContainText("Via gate");

  await page.goBack();
  await connections.getByRole("link", { name: "X1-KV7" }).click();
  await expect(page).toHaveURL(/\/spacetraders\/systems\/X1-KV7$/);
  // The system's waypoints load (the fixtures answer them), so the request can't outlive the test.
  await expect(page.getByRole("heading", { name: "X1-KV7", level: 1 })).toBeVisible();
});
