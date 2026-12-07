import { expect } from "@playwright/test";

import { expectNoHorizontalOverflow, testInEachTheme } from "./layout";

// A phone on its side is `md` wide but short: the Skills column sits beside the panel, pinned,
// with the Active Action docked at the bottom. Every Skill tab must still be reachable, from
// any scroll position, without the dock covering it.
testInEachTheme(
  "every Idle RPG Skill tab can be pressed on a phone held sideways",
  async (page) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.clock.install({ time: new Date("2026-01-01T09:00:00Z") });
    await page.goto("idle");

    await page.getByRole("button", { name: "Start Mine copper ore" }).click();

    // Scrolled well down the Mining list, the last tab is pressed and opens Combat.
    await page.getByRole("button", { name: "Start Mine starmetal ore" }).scrollIntoViewIfNeeded();

    const combat = page.getByRole("tab", { name: /^Combat/ });

    await combat.scrollIntoViewIfNeeded();

    const [tab, dock] = await Promise.all([
      combat.boundingBox(),
      page.getByRole("progressbar", { name: /^Active Action/ }).boundingBox(),
    ]);

    expect(tab, "the Combat tab isn't rendered").not.toBeNull();
    expect(
      (tab?.y ?? 0) + (tab?.height ?? 0),
      "the Combat tab is under the dock",
    ).toBeLessThanOrEqual(dock?.y ?? 0);

    await combat.click({ timeout: 3000 });

    await expect(page.getByRole("tablist", { name: "Areas" })).toBeVisible();

    await expectNoHorizontalOverflow(page, "Idle RPG sideways");
  },
);
