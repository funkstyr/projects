import { expect, test } from "@playwright/test";

import { openGameActions } from "../game-actions";

// A switch keeps its compact track on a touch screen. Inside a <label> the label is the target; a
// switch named by aria-label alone needs its own 44px: its ::after hit area grows around the track
// (packages/core-ui/src/switch.tsx). Measured on a copy of the real Vibrate switch, with every
// built class, placed in the Game actions sheet with no label around it.
test("a switch with no label around it is a 44px target on a touch screen", async ({ page }) => {
  await page.goto("royalty");
  await expect(page.getByRole("listbox", { name: /^Your hand/ })).toBeVisible();

  const sheet = await openGameActions(page);
  const vibrate = sheet.getByRole("switch", { name: "Vibrate" });

  await expect(vibrate).toBeVisible();

  const hits = await vibrate.evaluate((original) => {
    const bare = original.cloneNode(true);
    const sheetElement = original.closest('[role="dialog"]');

    if (!(bare instanceof HTMLElement) || sheetElement === null) {
      throw new Error("no Vibrate switch in a Game actions sheet to copy");
    }

    bare.setAttribute("aria-label", "Bare switch");
    bare.style.cssText = "position: fixed; top: 50%; left: 50%; z-index: 1000";
    sheetElement.append(bare);

    const box = bare.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = 21;

    // What a tap at each point reaches: the switch itself, or something else.
    return [
      [x, y - reach],
      [x, y + reach],
      [x - reach, y],
      [x + reach, y],
    ].map(([px = 0, py = 0]) => {
      const hit = document.elementFromPoint(px, py);

      return hit === bare || (hit !== null && bare.contains(hit));
    });
  });

  expect(hits, "taps 21px above, below, left and right of the track's centre").toEqual([
    true,
    true,
    true,
    true,
  ]);
});
