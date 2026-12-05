import { expect, test } from "@playwright/test";

import { WEB_URL } from "../../web-stack";
import { newUser, open, signUp } from "../../web-tests/users";
import { logTicker } from "../royalty/log-sheet";
import { recordFlow } from "./media";

// A signed-in Royalty Room's chat on a phone (guest Rooms carry none while GUEST_ROOM_CHAT is
// off): a half-typed line across closing the Log/Chat sheet, then the ticker after the phone is
// turned on its side, where the chat shows beside the Table, and back. Only steps that hold on
// main too are asserted, so the same flow captures a before and an after.
test(
  "Royalty Room chat on a phone: a draft and turning the phone",
  { tag: "@pr-media" },
  async ({ browser }, testInfo) => {
    test.setTimeout(180_000);

    const flow = await recordFlow(browser, testInfo, "royalty-chat-draft");
    const page = flow.page;

    await signUp(page, newUser("Phone"), WEB_URL);
    await open(page, `${WEB_URL}/royalty/m`);
    await page.getByRole("button", { name: "Open a Room" }).click();
    await expect(page).toHaveURL(/\/royalty\/m\/[^/]+$/);
    // `vite dev` floats its router and query devtools buttons over the dock; the product has none.
    await page.addStyleTag({
      content:
        'button[aria-label*="devtools" i], .tsqd-parent-container { display: none !important; }',
    });

    const friendContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const friend = await friendContext.newPage();

    await signUp(friend, newUser("Friend"), WEB_URL);
    await open(friend, page.url());

    const friendChat = friend.getByRole("region", { name: "Room chat" });

    const say = async (text: string) => {
      await friendChat.getByLabel("Message", { exact: true }).fill(text);
      await friendChat.getByRole("button", { name: "Send" }).click();
    };

    await say("hi from the big screen");
    await expect(logTicker(page)).toContainText("hi from the big screen");

    await logTicker(page).click();

    const sheet = page.getByRole("dialog", { name: "Log and chat" });

    await sheet.getByRole("tab", { name: /^Chat/ }).click();
    await sheet.getByLabel("Message", { exact: true }).fill("half a thought");
    await flow.snap("draft-typed");

    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await logTicker(page).click();
    await sheet.getByRole("tab", { name: /^Chat/ }).click();
    await flow.snap("draft-after-reopening");

    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();

    await page.setViewportSize({ width: 844, height: 390 });
    await say("seen on its side");
    await expect(
      page.getByRole("region", { name: "Room chat" }).getByText("seen on its side"),
    ).toBeVisible();
    await flow.snap("on-its-side");

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(logTicker(page)).toContainText("seen on its side");
    await flow.snap("upright-again");

    await friendContext.close();
    await flow.finish();
  },
);
