import { expect } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";
import { ASTEROID, shipAtAsteroid } from "./asteroid";
import { AGENT_SYMBOL, loadFixture, replayFixtures, serveEntries, test } from "./replay";
import { otherMarkets } from "./two-markets";

// At the asteroid, here served as uncharted (hand-built chart fixture): Chart, the result
// announced and Chart disabled as Already charted; the waypoint shows its traits and who charted
// it, from the response, not a refetch.
test("Chart an uncharted waypoint, then see who charted it", async ({ page }) => {
  await replayFixtures(page, ["status", "my-agent", "my-ships"], { extra: shipAtAsteroid() });
  await serveEntries(page, [...otherMarkets(), ...loadFixture("chart")]);

  await page.goto(`spacetraders/fleet/${AGENT_SYMBOL}-1`);

  const chart = page.getByRole("button", { name: "Chart" });

  await expect(chart).toBeEnabled();
  await chart.click();

  await expect(page.getByText(`Charted ${ASTEROID}`)).toBeVisible();
  await expect(chart).toBeDisabled();
  await expect(chart).toHaveAccessibleDescription("Already charted");

  await expectNoSeriousA11yViolations(page, "SpaceTraders chart");

  await page
    .getByRole("region", { name: "Navigation" })
    .getByRole("link", { name: ASTEROID })
    .click();

  await expect(page.getByRole("heading", { name: ASTEROID, level: 1 })).toBeVisible();

  const traits = page.getByRole("region", { name: "Traits" });

  await expect(traits).toContainText("Common Metal Deposits");
  await expect(traits).not.toContainText("Uncharted");
  await expect(page.getByText(/^Charted by PRJ-FX-XDKL258 on /)).toBeVisible();
  await expect(page.getByRole("link", { name: AGENT_SYMBOL })).toBeVisible();
});
