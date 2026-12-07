import { expect, test } from "@playwright/test";

import { expectTapTargets } from "./layout";

// The helpers the phone specs lean on, against plain markup: a wrong helper passes every spec.
test.describe("expectTapTargets", () => {
  test("measures a switch by the label wrapping it", async ({ page }) => {
    await page.setContent(`
      <label style="display: flex; width: 200px; height: 48px">
        Vibrate <button role="switch" aria-checked="false" style="width: 32px; height: 18px"></button>
      </label>
    `);

    await expectTapTargets(page.locator("body"), "a labelled switch");
  });

  test("measures any other control by its own box, even inside a big label", async ({ page }) => {
    await page.setContent(`
      <label style="display: flex; width: 200px; height: 48px">
        Name <button style="width: 20px; height: 20px">x</button>
      </label>
    `);

    await expect(expectTapTargets(page.locator("body"), "a small button")).rejects.toThrow(
      /x\W+ 20x20/,
    );
  });

  test("measures a link", async ({ page }) => {
    await page.setContent(`
      <nav><a href="#fleet" style="display: inline-flex; height: 20px">Fleet</a></nav>
    `);

    await expect(expectTapTargets(page.locator("body"), "a small link")).rejects.toThrow(
      /Fleet\W+ \d+x20/,
    );
  });

  test("skips a visually hidden input inside a visible label", async ({ page }) => {
    await page.setContent(`
      <label style="display: block; width: 200px; height: 48px">
        Name
        <input
          style="position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; border: 0;
            overflow: hidden; clip-path: inset(50%); white-space: nowrap"
        />
      </label>
    `);

    await expectTapTargets(page.locator("body"), "a hidden input");
  });
});
