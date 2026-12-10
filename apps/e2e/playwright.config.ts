import { defineConfig, devices } from "@playwright/test";

import { e2ePorts } from "./ports";
import { projectFilter } from "./project-filter";
import { roomsStack, ROOMS_SITE_URL } from "./rooms-stack";
import { webStack, WEB_URL } from "./web-stack";

// Every port comes from ports.ts, one set per checkout, and no server is
// ever reused (`reuseExistingServer: false`, strict ports): a busy port fails
// the run instead of testing another checkout's build.
const STATIC_URL = `http://localhost:${e2ePorts.static}/projects/`;

// A 375px-wide touch phone (coarse pointer, so core-ui's 44px targets apply) in Chromium.
const phone = {
  ...devices["Desktop Chrome"],
  viewport: { width: 375, height: 740 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
};

// A new project must also join a group in ci.yml's e2e-shard matrix
// (E2E_PROJECTS), or CI never runs it.
const projects = [
  {
    name: "chromium",
    testIgnore: ["rooms/**", "phone/**", "pr-media/**"],
    use: { ...devices["Desktop Chrome"] },
  },
  { name: "phone", testMatch: "phone/**/*.spec.ts", testIgnore: "phone/table/**", use: phone },
  // The Royalty Table mid-Game on a phone: its own project so CI runs it as a
  // job of its own, the phone specs being most of the static site's e2e time.
  { name: "phone-table", testMatch: "phone/table/**/*.spec.ts", use: phone },
  {
    name: "rooms",
    testMatch: "rooms/**/*.spec.ts",
    use: {
      ...devices["Desktop Chrome"],
      baseURL: ROOMS_SITE_URL,
    },
  },
  {
    name: "web",
    testDir: "./web-tests",
    use: { ...devices["Desktop Chrome"], baseURL: WEB_URL },
  },
];

// CI splits the suite across parallel jobs by project: E2E_PROJECTS="rooms"
// runs only that project and starts only the servers it needs. Unset, every
// project runs. (Playwright's --shard splits in order, which put every slow
// Room and signed-in spec in the last shard.)
const runs = projectFilter(
  process.env["E2E_PROJECTS"],
  projects.map((project) => project.name),
);

// The signed-in app's `vite dev`: started only for the projects that use it.
const startsWeb = runs("chromium", "phone", "web");

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Specs use their own Rooms and users, so they run side by side. CI sets
  // E2E_WORKERS per job (the runner also hosts the servers the specs use).
  workers: process.env.CI ? Number(process.env["E2E_WORKERS"] ?? 2) : undefined,
  // In CI also JSON, for the failed and flaky tests in the PR quality report
  // (scripts/e2e-report.ts).
  reporter: process.env.CI
    ? [
        ["html", { open: "never" }],
        ["json", { outputFile: "playwright-results.json" }],
      ]
    : "html",
  testIsolation: true,
  // `bun pr-media` captures these (playwright.pr-media.config.ts); the suite skips them.
  grepInvert: /@pr-media/,
  // Fails the run on CommonJS evaluated as ESM in the web dev server's SSR. Only when this run
  // started it: otherwise tmp/web-dev.log is an earlier run's.
  globalTeardown: startsWeb ? ["./web-dev-log.ts"] : [],
  use: {
    baseURL: STATIC_URL,
    trace: "on-first-retry",
    // Specs run with motion off, so nothing waits on an animation. A spec that
    // tests motion opts out: `test.use({ reducedMotion: "no-preference" })`.
    reducedMotion: "reduce",
  },
  projects: projects.filter((project) => runs(project.name)),
  // Some chromium and phone specs also use the rooms site or the signed-in app;
  // phone-table specs use the rooms site but never the signed-in app.
  webServer: [
    {
      command: `bun --cwd=../static run serve --port ${e2ePorts.static} --strictPort`,
      url: STATIC_URL,
      reuseExistingServer: false,
    },
    ...(runs("chromium", "phone", "phone-table", "rooms") ? roomsStack : []),
    ...(startsWeb ? webStack : []),
  ],
});
