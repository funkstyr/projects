import type { Page, Request } from "@playwright/test";

// How long the page may keep requests open after the test ends before they count as missed.
const SETTLE_LIMIT_MS = 10_000;

// Turns of the page's task queue with nothing open and nothing new, after which it has settled.
const QUIET_TURNS = 3;

// One task of the page's event loop, through a MessageChannel: page.clock fakes timers and
// animation frames, not this, so it turns under an installed or paused clock too. React's
// scheduler runs its work the same way, so a render and its effects get to start their fetches.
async function turn(page: Page): Promise<void> {
  try {
    await page.evaluate(
      async () =>
        await new Promise<void>((resolve) => {
          const channel = new MessageChannel();

          channel.port1.addEventListener("message", () => resolve(), { once: true });
          channel.port1.start();
          channel.port2.postMessage(undefined);
        }),
    );
  } catch {
    // A navigation replaced the document mid-turn: the next turn runs in the new one.
  }
}

export type RequestTracker = {
  // Waits until the page has no request open and starts none for a few turns of its event
  // loop: a fetch that a click or a render would start still starts, and every open one
  // finishes or is aborted. Returns the requests still open past the limit.
  settle: () => Promise<Array<string>>;
};

// Follows every request `page` makes, any host, from now on.
export function trackRequests(page: Page): RequestTracker {
  const open = new Set<Request>();
  let started = 0;

  page.on("request", (request) => {
    open.add(request);
    started += 1;
  });

  page.on("requestfinished", (request) => open.delete(request));
  page.on("requestfailed", (request) => open.delete(request));

  return {
    settle: async () => {
      const deadline = Date.now() + SETTLE_LIMIT_MS;
      let quiet = 0;

      while (quiet < QUIET_TURNS && !page.isClosed()) {
        if (Date.now() > deadline) {
          return [...open].map((request) => `${request.method()} ${request.url()} (still open)`);
        }

        const before = started;

        await turn(page);

        quiet = open.size === 0 && started === before ? quiet + 1 : 0;
      }

      return [];
    },
  };
}
