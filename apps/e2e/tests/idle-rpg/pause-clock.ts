import type { Page } from "@playwright/test";

// How far ahead of the page's clock to pause: room for the round trip between reading the time
// and pausing, while the installed clock keeps flowing.
const AHEAD_MS = 50;

const ATTEMPTS = 5;

// Stops an installed clock that is flowing, a moment from now. `pauseAt` refuses a time the
// clock has already passed, so on a slow runner it reads the time again and retries.
export async function pauseClock(page: Page): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    const now = await page.evaluate(() => Date.now());

    try {
      await page.clock.pauseAt(now + AHEAD_MS);

      return;
    } catch (error) {
      if (attempt === ATTEMPTS || !String(error).includes("to the past")) {
        throw error;
      }
    }
  }
}
