import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

type Impact = "minor" | "moderate" | "serious" | "critical";

// One known violation left in place on purpose: the rule, the element it fires
// on, and the follow-up issue that tracks fixing it.
type A11yExclusion = {
  rule: string;
  selector: string;
  reason: string;
};

type ScanOptions = {
  exclude?: ReadonlyArray<A11yExclusion>;
};

const BLOCKING: ReadonlySet<Impact> = new Set(["serious", "critical"]);

// Scans before a page that keeps changing is scanned as it is.
const MAX_SCANS = 3;

// Dialogs and sheets fade in; scanning mid-transition reads half-transparent
// text as low contrast. Wait for every finite animation to settle first.
export async function settleAnimations(page: Page) {
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);

    await Promise.all(finite.map((a) => a.finished.catch(() => undefined)));
  });
}

function isExcluded(rule: string, target: string, exclude: ReadonlyArray<A11yExclusion>) {
  return exclude.some((e) => e.rule === rule && e.selector === target);
}

// Starts counting the animations and transitions that begin on the page, from zero. The count
// lives on <html> as `data-a11y-scan-starts`, so it survives between `evaluate` calls.
async function countStarts(page: Page) {
  await page.evaluate(() => {
    const root = document.documentElement;

    if (root.dataset["a11yScanStarts"] === undefined) {
      const count = () => {
        root.dataset["a11yScanStarts"] = String(Number(root.dataset["a11yScanStarts"]) + 1);
      };

      document.addEventListener("animationstart", count, true);
      document.addEventListener("transitionrun", count, true);
    }

    root.dataset["a11yScanStarts"] = "0";
  });
}

async function startsSinceCounting(page: Page): Promise<number> {
  return page.evaluate(() => Number(document.documentElement.dataset["a11yScanStarts"]));
}

// A scan of the page at rest. Settling first only waits for animations already running: one that
// starts while axe scans (a bot's turn ending in Royalty) is read half-faded, as low-contrast
// text. So a scan during which anything started to move doesn't count: settle and scan again.
async function scanAtRest(page: Page) {
  for (let scan = 1; ; scan++) {
    await settleAnimations(page);
    await countStarts(page);

    const results = await new AxeBuilder({ page }).analyze();

    if (scan === MAX_SCANS || (await startsSinceCounting(page)) === 0) {
      return results;
    }
  }
}

// Runs axe on the current page and fails on any serious or critical violation,
// listing each as `rule (impact): target` so the failure reads without a trace.
// `context` names the screen in the failure message.
export async function expectNoSeriousA11yViolations(
  page: Page,
  context: string,
  options: ScanOptions = {},
) {
  const exclude = options.exclude ?? [];

  const { violations } = await scanAtRest(page);

  const lines = violations
    .filter((v) => v.impact !== undefined && v.impact !== null && BLOCKING.has(v.impact))
    .flatMap((v) =>
      v.nodes
        .map((n) => ({ target: n.target.join(" "), detail: n.any[0]?.message ?? v.help }))
        .filter(({ target }) => !isExcluded(v.id, target, exclude))
        .map(({ target, detail }) => `${v.id} (${v.impact}): ${target} — ${detail}`),
    );

  expect(lines, `serious/critical a11y violations on ${context}`).toEqual([]);
}
