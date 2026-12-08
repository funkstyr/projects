import { expect } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import { shipAtAsteroid, SURVEY_TIME } from "./asteroid";
import { AGENT_SYMBOL, replayFixtures, test } from "./replay";

const SHIP = `${AGENT_SYMBOL}-1`;

// At the engineered asteroid: Survey, wait out its cooldown, then Extract with the survey the
// picker chose (the most deposits): the survey is posted and the yield announced.
test("Survey, then Extract with the survey", async ({ page }) => {
  await page.clock.install({ time: SURVEY_TIME });
  await replayFixtures(page, ["status", "my-agent", "survey", "extract-with-survey"], {
    extra: shipAtAsteroid(),
  });

  await page.goto(`spacetraders/fleet/${SHIP}`);

  await page.getByRole("button", { name: "Survey" }).click();

  const picker = page.getByRole("combobox", { name: "Extract with" });

  await expect(picker).toContainText("Moderate · 2 IRON_ORE, 1 COPPER_ORE, 1 QUARTZ_SAND");
  await expect(page.getByRole("button", { name: /^Extract \(/ })).toBeDisabled();

  await expectNoSeriousA11yViolations(page, "SpaceTraders ship with surveys");

  await page.clock.fastForward("01:15");

  const extract = page.getByRole("button", { name: "Extract", exact: true });

  await expect(extract).toBeEnabled();

  const posted = page.waitForRequest((request) => request.url().endsWith("/extract/survey"));

  await extract.click();

  expect((await posted).postDataJSON()).toMatchObject({
    signature: "X1-DG43-BE5F-4A1C2D",
    size: "MODERATE",
  });
  await expect(page.getByRole("status").filter({ hasText: "Extracted" })).toHaveText(
    "Extracted 5 IRON_ORE",
  );
});
