import { expect, test } from "@playwright/test";

import { WEB_URL } from "../../web-stack";
import { newUser, open, signUp } from "../../web-tests/users";
import { expectTapTargets, testInEachTheme } from "./layout";

// The signed-in app's pages, so this runs against the `web` stack.
test.use({ baseURL: WEB_URL });

type Box = { x: number; y: number; width: number; height: number };

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

// Signing up on a phone lands on the Dashboard with nothing over its heading; a long name keeps
// the header in one row of 44px controls; the Account page's sections are headings.
testInEachTheme(
  "signed in on a phone: a clear Dashboard heading, a fitting header, Account headings",
  async (page) => {
    test.setTimeout(60_000);

    const user = { ...newUser("Phone"), name: `Phone ${"long name ".repeat(4).trim()}` };

    expect(user.name.length).toBeGreaterThanOrEqual(40);

    await signUp(page, user);

    const heading = page.getByRole("heading", { name: "Dashboard", level: 1 });
    const headingBox = await heading.boundingBox();

    for (const toast of await page
      .getByRole("region", { name: "Notifications" })
      .locator("li")
      .all()) {
      const box = await toast.boundingBox();

      if (box !== null && headingBox !== null) {
        expect(overlaps(box, headingBox), "a toast covers the Dashboard heading").toBe(false);
      }
    }

    const header = page.locator("header[data-site-header]");
    const width = page.viewportSize()?.width ?? 0;

    for (const control of [
      page
        .getByRole("button", { name: "Dark mode" })
        .or(page.getByRole("button", { name: "Light mode" })),
      page.getByRole("button", { name: `Account menu for ${user.name}` }),
    ]) {
      const box = await control.boundingBox();

      expect(
        (box?.x ?? Infinity) + (box?.width ?? 0),
        "a header control past the screen's edge",
      ).toBeLessThanOrEqual(width);
    }

    await expectTapTargets(header, "header with a long name");

    await open(page, "/account");

    for (const name of ["Theme", "Profile", "Password", "Sessions", "Danger zone"]) {
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    }
  },
);
