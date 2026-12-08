import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

// The shell's menus and sheets, the toast stack and the agent bridge load after the first paint:
// once the browser is idle, or on hover, focus or a press. These specs keep the browser from
// ever being idle, so only the user's own press can load them, and check that press still works
// on the shipped runtime (Redact, ADR-0012).
async function neverIdle(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.assign(window, { requestIdleCallback: () => 0, cancelIdleCallback: () => {} });
  });
}

// The JS files requested so far, by name.
function scriptsLoaded(page: Page): Array<string> {
  const scripts: Array<string> = [];

  page.on("request", (request) => {
    if (request.resourceType() === "script") {
      scripts.push(new URL(request.url()).pathname.split("/").pop() ?? "");
    }
  });

  return scripts;
}

test.beforeEach(async ({ page }) => {
  await neverIdle(page);
});

test("the first page loads no menu, sheet or agent code until it's wanted", async ({ page }) => {
  const scripts = scriptsLoaded(page);

  await page.goto("royalty");
  await expect(page.getByRole("button", { name: "Game actions" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Game actions" })).toHaveAttribute(
    "aria-haspopup",
    "menu",
  );

  expect(
    scripts.filter((name) => /^(game-actions|nav-menu-popup|toaster|ui-agent)-/.test(name)),
  ).toEqual([]);

  // And not a moment later either, once the page has settled. The toaster can load here by
  // design: the service worker's first install toasts "Ready to use offline.".
  await page.waitForLoadState("networkidle");

  expect(scripts.filter((name) => /^(game-actions|nav-menu-popup|ui-agent)-/.test(name))).toEqual(
    [],
  );
});

test("the first press on Game actions opens the menu once its code arrives", async ({ page }) => {
  const scripts = scriptsLoaded(page);

  await page.goto("royalty");

  const button = page.getByRole("button", { name: "Game actions" });

  await expect(button).toHaveAttribute("aria-expanded", "false");

  const pressed = Date.now();

  await button.click();

  const menu = page.getByRole("menu");

  await expect(menu.getByRole("menuitem", { name: "Restart" })).toBeVisible();
  await expect(menu).toBeFocused();

  expect(scripts.some((name) => name.startsWith("game-actions-"))).toBe(true);

  test.info().annotations.push({
    type: "first open",
    description: `${Date.now() - pressed} ms from press to menu, nothing preloaded`,
  });

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "Game actions" })).toBeFocused();
});

test("Enter on a focused Game actions opens the menu", async ({ page }) => {
  await page.goto("royalty");

  await page.getByRole("button", { name: "Game actions" }).focus();
  await page.keyboard.press("Enter");

  // Focus moves to the first item, as Enter on a loaded ⋯ puts it, so the arrow keys work.
  await expect(page.getByRole("menu").getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menu").getByRole("menuitem").nth(1)).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Game actions" })).toBeFocused();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true });

  test("the first tap on Sections opens the menu", async ({ page }) => {
    await page.goto("timer");

    const sections = page.getByRole("button", { name: "Sections" });

    await sections.tap();

    await expect(page.getByRole("menuitem", { name: "Royalty" })).toBeVisible();
  });

  test("Enter on a focused Sections opens the menu with its first link focused", async ({
    page,
  }) => {
    await page.goto("timer");

    await page.getByRole("button", { name: "Sections" }).focus();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("menuitem").first()).toBeFocused();
  });

  test("the first tap on Game actions opens the sheet", async ({ page }) => {
    await page.goto("royalty");

    await page.getByRole("button", { name: "Game actions" }).tap();

    await expect(
      page.getByRole("dialog", { name: "Game actions" }).getByRole("button", { name: "Rules" }),
    ).toBeVisible();
  });
});
