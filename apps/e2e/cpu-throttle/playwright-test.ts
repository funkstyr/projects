// @playwright/test for the flake gate's runs (cpu-throttle/tsconfig.json maps
// it here): the same API, with every page a browser context opens throttled
// E2E_CPU_THROTTLE times (default 6, the rate #379 reproduced a CI flake at)
// through the Chrome DevTools Protocol. Specs keep importing @playwright/test.
import { test as base } from "playwright/test";
import type { BrowserContext, Page } from "playwright/test";

// What apps/e2e imports from @playwright/test besides `test`
// (cpu-throttle.test.ts fails on a name missing here).
export { defineConfig, devices, expect } from "playwright/test";

const RATE = Number(process.env["E2E_CPU_THROTTLE"] ?? 6);
const throttled = new WeakSet<Page>();

async function throttle(page: Page): Promise<void> {
  if (throttled.has(page)) {
    return;
  }

  throttled.add(page);

  const cdp = await page.context().newCDPSession(page);

  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
}

// Pages from newPage() are throttled before the spec gets them; popups as
// they open.
function throttleContext(context: BrowserContext): BrowserContext {
  const newPage = context.newPage.bind(context);

  context.newPage = async () => {
    const page = await newPage();

    await throttle(page);

    return page;
  };

  context.on("page", (page) => {
    void throttle(page);
  });

  return context;
}

// Every context, Playwright's own `context` fixture's and a spec's
// browser.newContext() ones alike, comes from the worker's browser.
export const test = base.extend({
  browser: [
    async ({ browser }, use) => {
      const newContext = browser.newContext.bind(browser);

      browser.newContext = async (options) => throttleContext(await newContext(options));
      await use(browser);
    },
    { scope: "worker" },
  ],
});
