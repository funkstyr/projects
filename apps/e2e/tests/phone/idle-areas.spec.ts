import { expect } from "@playwright/test";

import { expectNoHorizontalOverflow, expectTapTargets, testInEachTheme } from "./layout";

const AREAS = ["Bronze", "Iron", "Steel", "Mithril", "Adamant", "Orichalcum", "Starmetal"];

testInEachTheme(
  "the Idle RPG's seven Area tabs scroll in one row on a phone with full-size controls",
  async (page) => {
    await page.goto("idle");

    await page.getByRole("tab", { name: /^Combat/ }).click();

    const areas = page.getByRole("tablist", { name: "Areas" });

    await expect(areas.getByRole("tab")).toHaveText(AREAS);

    await areas.getByRole("tab", { name: "Starmetal" }).click();

    await expect(page.getByRole("article", { name: "Star dragon" })).toBeVisible();

    // One row: the first and last tab share a line, the last scrolled into view to be pressed.
    const [first, last] = await Promise.all([
      areas.getByRole("tab", { name: "Bronze" }).boundingBox(),
      areas.getByRole("tab", { name: "Starmetal" }).boundingBox(),
    ]);

    expect(last?.y).toBe(first?.y);

    await expectNoHorizontalOverflow(page, "Areas");
    await expectTapTargets(areas, "Areas");
  },
);
