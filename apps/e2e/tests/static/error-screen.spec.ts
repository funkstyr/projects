import { expect, test } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "../a11y";

// A render error shows the router's error screen, not a blank page. The home page throws on
// `?crash-test` (game-shell's CrashProbe). This build has no rooms-worker, so nothing reports.
test("a page that throws while rendering shows the error screen with Reload", async ({ page }) => {
  const reports: Array<string> = [];

  page.on("request", (request) => {
    if (request.url().endsWith("/client-errors")) {
      reports.push(request.url());
    }
  });

  await page.goto("?crash-test");

  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();

  await expectNoSeriousA11yViolations(page, "error screen");

  // Without the flag the same page renders again.
  await page.goto("");
  await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
  expect(reports).toEqual([]);
});
