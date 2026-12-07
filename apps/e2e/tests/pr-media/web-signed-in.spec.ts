import { expect, test } from "@playwright/test";

import { WEB_URL } from "../../web-stack";
import { newUser, open, signUp } from "../../web-tests/users";
import { recordFlow } from "./media";

// `vite dev` floats its router and query devtools buttons over the page; the product has none.
const HIDE_DEVTOOLS =
  'button[aria-label*="devtools" i], .tsqd-parent-container { display: none !important; }';

// The signed-in app's own pages on a phone, for #242's audit: the dashboard, each section of
// Account (profile, password, sessions), the chat Room list and a Room with a few messages.
test(
  "Signed-in pages on a phone: dashboard, account and chat",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    test.setTimeout(180_000);

    const flow = await recordFlow(browser, testInfo, "web-signed-in");
    const page = flow.page;

    const visit = async (path: string) => {
      await open(page, `${WEB_URL}${path}`);
      await page.addStyleTag({ content: HIDE_DEVTOOLS });
    };

    await signUp(page, newUser("Phone"), WEB_URL);
    await page.addStyleTag({ content: HIDE_DEVTOOLS });
    await flow.snap("dashboard");

    await page.mouse.wheel(0, 800);
    await flow.snap("dashboard-scrolled");

    await visit("/account");
    await expect(page.getByRole("heading", { name: "Account" })).toBeVisible();
    await flow.snap("account-profile");

    await page.getByLabel("Current password", { exact: true }).scrollIntoViewIfNeeded();
    await flow.snap("account-password");

    // Card titles aren't headings (an audit finding in itself), so they're found by text.
    await page.getByText("Sessions", { exact: true }).scrollIntoViewIfNeeded();
    await flow.snap("account-sessions");

    await page.getByText("Danger zone", { exact: true }).scrollIntoViewIfNeeded();
    await flow.snap("account-danger-zone");

    await visit("/chat");
    await page.getByRole("button", { name: "Create Room" }).click();
    await expect(page).toHaveURL(/\/chat\/r\/[^/]+$/);

    const room = page.url();
    const friend = await flow.other();

    await signUp(friend, newUser("Friend"), WEB_URL);
    await open(friend, room);

    for (const [who, text] of [
      [friend, "hey, are you on your phone?"],
      [page, "yep, checking how chat looks"],
      [friend, "a slightly longer message to see how a reply wraps across a narrow screen"],
    ] as const) {
      await who.getByLabel("Message", { exact: true }).fill(text);
      await who.getByRole("button", { name: "Send" }).click();
      await expect(page.getByText(text)).toBeVisible();
    }

    await flow.snap("room");

    await page.getByLabel("Message", { exact: true }).focus();
    await flow.snap("room-typing");

    await visit("/chat");
    await flow.snap("room-list");

    await flow.finish();
  },
);
