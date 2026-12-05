import { expect, test } from "@playwright/test";

import { recordFlow } from "./media";

// The brand primary where it shows most: the header's home link on the
// launcher, then the workout timer's filled buttons and its set editor.
test(
  "Brand colors: home and the workout timer",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    const flow = await recordFlow(browser, testInfo, "brand-colors");
    const { page } = flow;

    await page.goto("./");
    await expect(page.getByRole("link", { name: "Open Royalty" })).toBeVisible();
    await flow.snap("home");

    await page.goto("timer");
    await expect(page.getByText("No workouts yet")).toBeVisible();
    await flow.snap("timer");

    await page.getByRole("tab", { name: "Sets" }).click();
    await page.getByRole("button", { name: "Create set" }).click();
    await expect(page.getByRole("heading", { name: "New set" })).toBeVisible();
    await page.getByLabel("Name").fill("Intervals");
    await flow.snap("set-editor");

    await flow.finish();
  },
);
