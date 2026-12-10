import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig, mergeConfig } from "vitest/config";

/** @typedef {import("vitest/config").ViteUserConfig} ViteUserConfig */
/** @typedef {NonNullable<ViteUserConfig["test"]>} TestConfig */

const browserSetupFile = fileURLToPath(new URL("./vitest-setup-browser.ts", import.meta.url));

const uiSdkSetupFile = fileURLToPath(new URL("./vitest-setup-ui-sdk.ts", import.meta.url));

/**
 * One zone and locale for every test run, whatever the machine (a laptop abroad, CI's UTC):
 * a date or number renders the same everywhere, and no test file sets `TZ` for the others.
 * Code that needs another zone takes it as input (e.g. spacetraders' `formatDeadline`).
 * Set here, in the process that loads the config, so the worker processes Vitest forks
 * inherit it before ICU reads it (Node reads the locale once, at startup), and again as
 * `test.env` for each worker. `LC_ALL` because it outranks `LANG`.
 */
const pinnedEnv = { TZ: "UTC", LANG: "en_US.UTF-8", LC_ALL: "en_US.UTF-8" };

Object.assign(process.env, pinnedEnv);

/**
 * Never collect tests from a StrykerJS sandbox (`bun run mutation` copies a package there; an
 * interrupted run can leave one behind), on top of Vitest's own excludes.
 */
const baseExclude = [...configDefaults.exclude, "**/.stryker-tmp/**"];

/**
 * A preset's `test` block with a workspace's overrides on top. `exclude` and `env` add to the
 * preset's rather than replace them, so a workspace that excludes its own files or sets its
 * own env (apps/server) keeps the sandbox exclude and the pinned zone.
 *
 * @param {TestConfig} base
 * @param {TestConfig} overrides
 * @returns {TestConfig}
 */
function withOverrides(base, overrides) {
  return {
    ...base,
    ...overrides,
    exclude: [...baseExclude, ...(overrides.exclude ?? [])],
    env: { ...pinnedEnv, ...overrides.env },
  };
}

// CI's 2-core runner runs every package's tests at once under turbo, so
// CPU-heavy tests (minimax search, agent-driven UI flows) can take several
// times longer there than locally. Locally the 5s default keeps hangs quick
// to notice.
const testTimeout = process.env.CI ? 20_000 : 5000;

/**
 * In GitHub Actions Vitest adds its `github-actions` reporter, which writes a
 * job summary titled "Vitest Test Report" for every workspace. Title it with
 * the workspace's package name (turbo runs vitest from the workspace dir) so
 * the summaries can be told apart. Elsewhere the key is left out: even an
 * undefined `reporters` replaces Vitest's defaults and silences the run.
 *
 * @type {Pick<TestConfig, "reporters">}
 */
const reporterConfig =
  process.env.GITHUB_ACTIONS === "true"
    ? {
        reporters: [
          "default",
          ["github-actions", { jobSummary: { title: `Vitest: ${workspaceName()}` } }],
        ],
      }
    : {};

/** @returns {string} */
function workspaceName() {
  /** @type {{ name?: string }} */
  const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8"));

  return pkg.name ?? basename(process.cwd());
}

/**
 * v8 coverage for `vitest run --coverage` (each workspace's `coverage`
 * script), or for every test run when `VITEST_COVERAGE=1`: CI sets that so
 * the suite runs once and still reports coverage. Every source file counts,
 * tested or not, so an untested new file lowers the number. `json-summary`
 * feeds the ratchet in scripts/coverage.ts.
 *
 * @type {TestConfig["coverage"]}
 */
const coverage = {
  enabled: process.env.VITEST_COVERAGE === "1",
  provider: "v8",
  reporter: ["text-summary", "json-summary"],
  include: ["src/**/*.{ts,tsx}"],
  exclude: [
    "**/*.test.{ts,tsx}",
    "**/*.spec.{ts,tsx}",
    "**/__tests__/**",
    "**/_test-utils.ts",
    "**/*.d.ts",
    "**/*.gen.ts",
  ],
};

/**
 * @param {TestConfig} [overrides]
 * @returns {ViteUserConfig}
 */
export function nodePreset(overrides = {}) {
  return defineConfig({
    test: withOverrides(
      { environment: "node", coverage, ...reporterConfig, testTimeout },
      overrides,
    ),
  });
}

/**
 * A package whose test files leave nothing behind (DOM, timers, mocks,
 * module state) can pass `{ isolate: false }`: one jsdom per worker instead
 * of one per test file, which was half of a jsdom suite's time. Check it on
 * one worker in shuffled orders first, where every file shares the jsdom:
 * `vitest run --no-isolate --maxWorkers=1 --sequence.shuffle.files`.
 *
 * @param {TestConfig} [overrides]
 * @returns {ViteUserConfig}
 */
export function browserPreset(overrides = {}) {
  return defineConfig({
    test: withOverrides(
      {
        environment: "jsdom",
        setupFiles: [browserSetupFile],
        coverage,
        ...reporterConfig,
        testTimeout,
      },
      overrides,
    ),
  });
}

/**
 * The browser preset plus the ui-sdk jsdom stubs (popover, layout,
 * matchMedia): for packages whose tests drive ui-sdk components.
 *
 * @param {TestConfig} [overrides]
 * @returns {ViteUserConfig}
 */
export function uiPreset(overrides = {}) {
  return browserPreset({ setupFiles: [browserSetupFile, uiSdkSetupFile], ...overrides });
}

/**
 * The ui preset for a Vite app: also resolves the app's tsconfig `paths`
 * (the `@/*` alias).
 *
 * @param {TestConfig} [overrides]
 * @returns {ViteUserConfig}
 */
export function uiAppPreset(overrides = {}) {
  return mergeConfig(uiPreset(overrides), { resolve: { tsconfigPaths: true } });
}
