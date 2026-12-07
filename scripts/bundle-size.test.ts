import { describe, expect, test } from "bun:test";

import {
  assetKey,
  compareApp,
  initialLoad,
  overBudget,
  renderBundleSection,
  signedKb,
} from "./bundle-size";
import type { BundleSizes, InitialSizes } from "./bundle-size";

const KB = 1024;

describe("assetKey", () => {
  test("drops the content hash so a rebuilt asset keeps its name", () => {
    expect(assetKey("assets/royalty.m._slug-f487pg8q.js")).toBe("assets/royalty.m._slug.js");
    expect(assetKey("assets/index-Bpi_-L-b.css")).toBe("assets/index.css");
  });

  test("leaves an unhashed name alone", () => {
    expect(assetKey("sw.js")).toBe("sw.js");
  });
});

describe("compareApp", () => {
  test("totals JS and CSS and lists assets that changed by 1 kB or more, largest first", () => {
    const result = compareApp(
      "static",
      { "a.js": 10 * KB, "b.js": 5 * KB, "c.css": 2 * KB, "tiny.js": 100 },
      { "a.js": 12 * KB, "b.js": 5 * KB, "c.css": 2 * KB, "tiny.js": 600, "new.js": 4 * KB },
    );

    expect(result.js).toEqual({ before: 15 * KB + 100, after: 21 * KB + 600 });
    expect(result.css).toEqual({ before: 2 * KB, after: 2 * KB });
    expect(result.changes.map((c) => c.asset)).toEqual(["new.js", "a.js"]);
  });
});

describe("signedKb", () => {
  test("points up or down, and reads ±0 under 0.1 kB", () => {
    expect(signedKb(2 * KB)).toBe("▲2.0 kB");
    expect(signedKb(-3 * KB)).toBe("▼3.0 kB");
    expect(signedKb(50)).toBe("±0");
  });
});

const render = (
  base: BundleSizes | undefined,
  current: BundleSizes,
  bundleOk = false,
  baseIsPrBase = true,
  initial: { base?: InitialSizes; current?: InitialSizes } = {},
) =>
  renderBundleSection({
    base: base === undefined ? undefined : { sizes: base, initial: initial.base ?? {} },
    current: { sizes: current, initial: initial.current ?? {} },
    bundleOk,
    baseIsPrBase,
  });

describe("renderBundleSection", () => {
  test("says there's nothing to compare when main has no sizes", () => {
    const section = render(undefined, { static: { "a.js": 2 * KB } });

    expect(section.status).toBe("pass");
    expect(section.body).toContain("no sizes recorded for main yet");
    expect(section.body).toContain("static 2.0 kB JS");
  });

  test("is one line when no asset changed by 1 kB", () => {
    const sizes = { static: { "a.js": 3 * KB }, web: { "b.js": 5 * KB } };
    const section = render(sizes, sizes);

    expect(section.status).toBe("pass");
    expect(section.detail).toBe("±0");
    expect(section.body).toBe(
      "**Bundle** (gzipped JS): static 3.0 kB, web 5.0 kB. No asset changed by 1 kB or more against main.\n",
    );
  });

  test("lists what grew, with the totals and their change from main", () => {
    const section = render(
      { static: { "a.js": 100 * KB, "a.css": 10 * KB } },
      { static: { "a.js": 102 * KB, "a.css": 10 * KB } },
    );

    expect(section.status).toBe("pass");
    expect(section.detail).toBe("▲2.0 kB");
    expect(section.body).toContain("static JS 102.0 kB (▲2.0 kB), CSS 10.0 kB (±0)");
    expect(section.body).toContain("| static | `a.js` | 100.0 kB | 102.0 kB | ▲2.0 kB |");
    expect(section.body).not.toContain("⚠️");
  });

  test("warns when JS grows by more than 5% but stays within the budget", () => {
    const section = render({ web: { "a.js": 20 * KB } }, { web: { "a.js": 22 * KB } });

    expect(section.status).toBe("warn");
    expect(section.body).toContain("⚠️ JS grew by more than 5%");
  });

  test("marks new and removed assets", () => {
    const section = render({ web: { "old.js": 3 * KB } }, { web: { "new.js": 3 * KB } });

    expect(section.body).toContain("| web | `new.js` | new | 3.0 kB | ▲3.0 kB |");
    expect(section.body).toContain("| web | `old.js` | 3.0 kB | removed | ▼3.0 kB |");
  });
});

// Twelve JS chunks of the same size.
const chunks = (each: number) =>
  Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`c${i}.js`, each]));

describe("the bundle budget", () => {
  const base = { web: { "a.js": 500 * KB, "b.js": 100 * KB } };
  const grown = { web: { "a.js": 509 * KB, "b.js": 103 * KB } };

  test("allows exactly 10 kB of growth", () => {
    const atBudget = { web: { "a.js": 510 * KB, "b.js": 100 * KB } };

    expect(render(base, atBudget).status).toBe("pass");
  });

  test("fails past 10 kB without bundle-ok, naming the asset that grew most and the override", () => {
    const section = render(base, grown);

    expect(overBudget([compareApp("web", base.web, grown.web)])).toEqual([
      {
        app: "web",
        growth: 12 * KB,
        biggest: { asset: "a.js", before: 500 * KB, after: 509 * KB },
      },
    ]);
    expect(section.status).toBe("fail");
    expect(section.detail).toBe("▲12.0 kB");
    expect(section.body).toContain(
      "❌ **web** JS grew 12.0 kB, over the 10.0 kB budget, most in `a.js` (▲9.0 kB).",
    );
    expect(section.body).toContain("add the `bundle-ok` label and re-run the `build` job");
  });

  // Right after a merge, main's run for the PR's base may not have recorded
  // sizes yet; an older run would charge the PR for that merge's growth.
  test("only warns when main's sizes are from an older commit than the PR's base", () => {
    const section = render(base, grown, false, false);

    expect(section.status).toBe("warn");
    expect(section.body).toContain("compared with an older main run");
    expect(section.body).not.toContain("add the `bundle-ok` label");
  });

  // Twelve chunks each growing 0.9 kB: no single asset is listed, but the app
  // grew 10.8 kB in all.
  describe("when no single asset moved by 1 kB", () => {
    test("still fails past the budget", () => {
      const section = render({ web: chunks(100 * KB) }, { web: chunks(100.9 * KB) });

      expect(section.status).toBe("fail");
      expect(section.detail).toBe("▲10.8 kB");
      expect(section.body).toContain("❌ **web** JS grew 10.8 kB, over the 10.0 kB budget.");
    });

    test("only warns past the budget with bundle-ok", () => {
      const section = render({ web: chunks(100 * KB) }, { web: chunks(100.9 * KB) }, true);

      expect(section.status).toBe("warn");
      expect(section.body).toContain("Accepted with the `bundle-ok` label.");
    });

    test("still warns past 5%", () => {
      const section = render({ web: chunks(10 * KB) }, { web: chunks(10.6 * KB) });

      expect(section.status).toBe("warn");
      expect(section.body).toContain("⚠️ JS grew by more than 5%");
    });
  });

  test("passes with a warning when the PR has bundle-ok", () => {
    const section = render(base, grown, true);

    expect(section.status).toBe("warn");
    expect(section.body).toContain("Accepted with the `bundle-ok` label.");
  });
});

describe("initialLoad", () => {
  test("adds up the gzipped size of the assets a first visit downloads", () => {
    expect(initialLoad({ "assets/index.js": 80 * KB, "assets/index.css": 15 * KB })).toBe(95 * KB);
  });
});

// One app's record: an entry, its CSS, and a lazy chunk.
const initialRecord = (entry: number, lazy = 300 * KB) => ({
  sizes: {
    static: { "assets/index.js": entry, "assets/index.css": 15 * KB, "assets/lazy.js": lazy },
  },
  initial: { static: { "assets/index.js": entry, "assets/index.css": 15 * KB } },
});

const renderInitial = (
  base: ReturnType<typeof initialRecord>,
  current: ReturnType<typeof initialRecord>,
  bundleOk = false,
) =>
  render(base.sizes, current.sizes, bundleOk, true, {
    base: base.initial,
    current: current.initial,
  });

describe("the initial-load budget", () => {
  test("reports each app's initial load beside its change from main", () => {
    const section = renderInitial(initialRecord(80 * KB), initialRecord(78 * KB));

    expect(section.status).toBe("pass");
    expect(section.body).toContain(
      "Initial load (entry JS, CSS and preloads): static 93.0 kB (▼2.0 kB)",
    );
  });

  test("says there's no initial load to compare when main didn't record one", () => {
    const current = initialRecord(80 * KB);
    const section = render(current.sizes, current.sizes, false, true, { current: current.initial });

    expect(section.body).toContain(
      "Initial load (entry JS, CSS and preloads): static 95.0 kB (new)",
    );
  });

  test("allows exactly 5 kB of growth", () => {
    expect(renderInitial(initialRecord(80 * KB), initialRecord(85 * KB)).body).not.toContain("❌");
  });

  // Moving 6 kB from a lazy chunk into the entry keeps the app's JS flat, but
  // every first visit now downloads it.
  test("fails when the initial load grows past 5 kB, even when the app's JS doesn't", () => {
    const section = renderInitial(initialRecord(80 * KB), initialRecord(86 * KB, 294 * KB));

    expect(section.status).toBe("fail");
    expect(section.body).toContain(
      "❌ **static** initial load grew 6.0 kB, over the 5.0 kB budget. Load what the first paint doesn't need lazily;",
    );
    expect(section.body).toContain("add the `bundle-ok` label");
  });

  test("counts a chunk the entry newly preloads", () => {
    const base = initialRecord(80 * KB);
    const current = initialRecord(80 * KB);
    const preloaded = { static: { ...current.initial.static, "assets/lazy.js": 300 * KB } };

    const section = render(base.sizes, current.sizes, false, true, {
      base: base.initial,
      current: preloaded,
    });

    expect(section.status).toBe("fail");
    expect(section.body).toContain("**static** initial load grew 300.0 kB");
  });

  test("only warns with bundle-ok", () => {
    const section = renderInitial(initialRecord(80 * KB), initialRecord(90 * KB), true);

    expect(section.status).toBe("warn");
    expect(section.body).toContain(
      "⚠️ **static** initial load grew 10.0 kB, over the 5.0 kB budget. Accepted with the `bundle-ok` label.",
    );
  });
});
