import { expect, test } from "@playwright/test";

// Icon links must resolve against the site's base path, not the current
// route: a relative `./favicon.png` on `/projects/royalty/m` asks for
// `/projects/royalty/favicon.png` and 404s (#169).
// The favicon is an SVG with a PNG fallback, so `rel="icon"` alone matches two links.
const ICON_LINKS = [
  { selector: 'link[rel="icon"][type="image/svg+xml"]', file: "favicon.svg" },
  { selector: 'link[rel="icon"][type="image/png"]', file: "favicon.png" },
  { selector: 'link[rel="apple-touch-icon"]', file: "pwa-icon.svg" },
  { selector: 'link[rel="mask-icon"]', file: "pwa-icon.svg" },
];

test("icon links resolve to the base path on a deep route", async ({ page, baseURL }) => {
  const failedIcons: Array<string> = [];

  page.on("response", (response) => {
    if (/\.(png|svg)$/.test(new URL(response.url()).pathname) && !response.ok()) {
      failedIcons.push(`${response.status()} ${response.url()}`);
    }
  });

  await page.goto("royalty/m");
  await expect(
    page.getByRole("heading", { name: "Online play isn't available here" }),
  ).toBeVisible();

  for (const { selector, file } of ICON_LINKS) {
    const href = await page.locator(selector).evaluate((link: HTMLLinkElement) => link.href);

    expect(href, selector).toBe(new URL(file, baseURL).href);

    const response = await page.request.get(href);

    expect(response.status(), `${selector} ${href}`).toBe(200);
    // A SPA fallback answers 200 with index.html; the icon must be an image.
    expect(response.headers()["content-type"], `${selector} ${href}`).toMatch(/^image\//);
  }

  expect(failedIcons).toEqual([]);
});
