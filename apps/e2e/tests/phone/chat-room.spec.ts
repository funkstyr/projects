import { expect, test } from "@playwright/test";

import { WEB_URL } from "../../web-stack";
import { newUser, open, signUp } from "../../web-tests/users";
import { expectNoSeriousA11yViolations } from "../a11y";
import {
  expectNoOverflowInMain,
  expectOnScreen,
  expectTapTargets,
  testInEachTheme,
} from "./layout";

// Chat Rooms belong to the signed-in app, so this runs against the `web` stack.
test.use({ baseURL: WEB_URL });

const LONG = "a slightly longer message to see how a reply wraps across a narrow screen";

// On a phone a chat Room is one column: each message's text spans the screen under its sender,
// the composer is full width and on screen, and the Members list is a sheet.
testInEachTheme(
  "a chat Room on a phone: readable messages, a Members sheet, the composer on screen",
  async (page) => {
    // Two sign-ups against `vite dev`.
    test.setTimeout(90_000);

    const me = newUser("Phone");
    const other = newUser("Friend");

    await signUp(page, me);
    await open(page, "/chat");
    await page.getByRole("button", { name: "Create Room" }).click();
    await expect(page).toHaveURL(/\/chat\/r\/[^/]+$/);

    const friendContext = await page.context().browser()?.newContext();
    const friend = await friendContext?.newPage();

    if (friend === undefined) {
      throw new Error("no second page");
    }

    await signUp(friend, other, WEB_URL);
    await open(friend, page.url());

    for (const [who, text] of [
      [friend, "hey, are you on your phone?"],
      [page, "yep, checking how chat looks"],
      [friend, LONG],
    ] as const) {
      await who.getByLabel("Message", { exact: true }).fill(text);
      await who.getByRole("button", { name: "Send" }).click();
      await expect(page.getByText(text)).toBeVisible();
    }

    const messages = page.getByRole("list", { name: "Messages" });
    const text = await page.getByText(LONG).boundingBox();
    const width = page.viewportSize()?.width ?? 0;

    expect(text?.width ?? 0, "the long message's text width").toBeGreaterThan(width * 0.7);
    await expect(messages).toContainText(other.name);

    await expectOnScreen(
      page.getByLabel("Message", { exact: true }).or(page.getByRole("button", { name: "Send" })),
      "chat Room composer",
    );
    await expectNoOverflowInMain(page, "chat Room");
    await expectTapTargets(page.getByRole("main"), "chat Room");

    await page.getByRole("button", { name: "Members (2)" }).click();

    const sheet = page.getByRole("dialog", { name: "Members (2)" });

    await expect(sheet).toContainText(me.name);
    await expect(sheet).toContainText(other.name);
    await expectNoSeriousA11yViolations(page, "chat Room: Members sheet");

    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();

    await page.getByRole("button", { name: "Members (2)" }).click();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();

    await friendContext?.close();
  },
);
