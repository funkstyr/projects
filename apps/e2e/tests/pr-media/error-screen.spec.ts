import { expect, test } from "@playwright/test";

import { recordFlow } from "./media";

// The router's error screen, from the home page's crash probe (`?crash-test`).
test("Error screen: a render error", { tag: "@pr-media" }, async ({ browser }, testInfo) => {
  const flow = await recordFlow(browser, testInfo, "error-screen");
  const { page } = flow;

  await page.goto("./?crash-test");
  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await flow.snap("error-screen");

  await flow.finish();
});
