import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

// The browser chrome follows the app's theme, not the OS: one theme-color tag holding the active
// --background token (packages/core-ui/src/theme-color.ts).
const chrome = (page: Page) =>
  page.evaluate(() => ({
    theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
    background: getComputedStyle(document.documentElement).getPropertyValue("--background").trim(),
    themeColors: [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map(
      (meta) => meta.content,
    ),
  }));

const expectChrome = async (page: Page, theme: "dark" | "light") => {
  await expect.poll(async () => (await chrome(page)).theme).toBe(theme);
  await expect
    .poll(async () => {
      const { background, themeColors } = await chrome(page);

      return themeColors.length === 1 && themeColors[0] === background && background !== "";
    })
    .toBe(true);
};

test.use({ colorScheme: "light" });

test("theme-color is the saved theme's background, and follows the toggle", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded") === null) {
      localStorage.setItem("theme", "dark");
      sessionStorage.setItem("seeded", "1");
    }
  });
  await page.goto("");

  // Saved dark on a light OS: the chrome is dark too.
  await expectChrome(page, "dark");

  await page.getByRole("button", { name: "Dark mode" }).click();

  await expectChrome(page, "light");
});
