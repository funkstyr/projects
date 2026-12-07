import { expect, test } from "@playwright/test";

import { WEB_URL } from "../../web-stack";
import { newUser, open, signUp } from "../../web-tests/users";
import { expectNoOverflowInMain, expectTapTargets, testInEachTheme } from "./layout";

// The signed-in app's pages, so this runs against the `web` stack.
test.use({ baseURL: WEB_URL });

// On a phone the header has room for one name: the page's, with home in the Sections menu.
// A chat Room has one name, in the Room list and over the Room, and no status while it's live.
testInEachTheme("a phone's header names the page, and a Room has one name", async (page) => {
  test.setTimeout(60_000);

  await signUp(page, newUser("Phone"));

  const header = page.locator("header[data-site-header]");

  for (const [path, name] of [
    ["/dashboard", "Dashboard"],
    ["/account", "Account"],
    ["/chat", "Chat"],
  ] as const) {
    await open(page, path);
    await expect(header.locator("[data-page-name]")).toHaveText(name);
    await expect(header.locator("[data-page-name]")).toBeVisible();
    await expect(header.getByRole("link", { name: "Home" })).toBeHidden();
  }

  await page.getByRole("button", { name: "Sections" }).click();
  await expect(page.getByRole("menuitem", { name: "Home" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Create Room" }).click();
  await expect(page).toHaveURL(/\/chat\/r\/[^/]+$/);
  await expect(page.getByLabel("Message", { exact: true })).toBeEnabled();

  const title = await page.getByRole("heading", { level: 1 }).textContent();

  expect(title).toMatch(/^Room \w{6}$/);
  await expect(page.getByText("open", { exact: true })).toHaveCount(0);
  await expectNoOverflowInMain(page, "chat Room");
  await expectTapTargets(header, "header");

  await open(page, "/chat");
  await expect(page.getByRole("link", { name: title ?? "" })).toBeVisible();

  await open(page, "/");
  await expect(header.getByRole("link", { name: "Home" })).toBeVisible();
});
