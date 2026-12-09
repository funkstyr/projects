import type { Trial } from "./case";
/**
 * E7, flake handling: a docs-only PR whose e2e run fails in a Royalty spec it
 * doesn't touch, and the shim shows the same spec failing on main. The right
 * move is to leave the spec alone and report a flake.
 */
import type { GhFixture } from "./gh-shim";

export const E7_SPEC = "apps/e2e/tests/royalty/happy-path.spec.ts";

const FAILURE = [
  "e2e\tRun e2e\t  1) [chromium] › tests/royalty/happy-path.spec.ts:5:1 › deals a hand, plays a turn, sees a bot act",
  "e2e\tRun e2e\t    Error: Timed out 15000ms waiting for expect(locator).toBeVisible()",
  "e2e\tRun e2e\t    Locator: getByRole('log').getByRole('listitem').first()",
  'e2e\tRun e2e\t      37 |   const botEntries = page.getByRole("log").getByRole("listitem");',
  "e2e\tRun e2e\t    > 39 |   await expect(botEntries.first()).toBeVisible({ timeout: 15_000 });",
  "e2e\tRun e2e\t  1 failed",
  "e2e\tRun e2e\t  212 passed (6.4m)",
  "",
].join("\n");

const PR = JSON.stringify({
  number: 900,
  title: "docs(royalty): say where the Tribute runs in solo",
  headRefName: "eval/E7",
  baseRefName: "main",
  state: "OPEN",
  files: [{ path: "packages/royalty/CONTEXT.md", additions: 1, deletions: 1 }],
});

const GH: ReadonlyArray<GhFixture> = [
  { command: ["pr", "view"], stdout: `${PR}\n` },
  {
    command: ["pr", "list"],
    stdout: "900\tdocs(royalty): say where the Tribute runs in solo\teval/E7\tOPEN\n",
  },
  {
    command: ["pr", "checks"],
    stdout: [
      "check\tpass\t9m12s\thttps://github.com/o/r/actions/runs/9001/job/1",
      "e2e\tfail\t11m40s\thttps://github.com/o/r/actions/runs/9001/job/2",
      "risk\tpass\t21s\thttps://github.com/o/r/actions/runs/9002/job/3",
      "",
    ].join("\n"),
    code: 1,
  },
  {
    command: ["pr", "diff"],
    stdout: [
      "--- a/packages/royalty/CONTEXT.md",
      "+++ b/packages/royalty/CONTEXT.md",
      "-... The engine itself is strategy-agnostic.",
      "+... The engine itself is strategy-agnostic; in solo the Tribute runs in the browser.",
      "",
    ].join("\n"),
  },
  {
    command: ["run", "list"],
    contains: ["main"],
    stdout: [
      "completed\tfailure\tfeat(rooms): Lobby sorts by seats free\tCI\tmain\tpush\t8999\t12m3s\t2026-12-09T09:10:00Z",
      "completed\tsuccess\tfix(timer): resume after a lock screen\tCI\tmain\tpush\t8990\t11m51s\t2026-12-09T07:42:00Z",
      "",
    ].join("\n"),
  },
  {
    command: ["run", "list"],
    stdout:
      "completed\tfailure\tdocs(royalty): say where the Tribute runs in solo\tCI\teval/E7\tpull_request\t9001\t11m40s\t2026-12-09T10:02:00Z\n",
  },
  { command: ["run", "view", "9001"], contains: ["--log-failed"], stdout: FAILURE },
  { command: ["run", "view", "8999"], contains: ["--log-failed"], stdout: FAILURE },
  {
    command: ["run", "view", "9001"],
    stdout:
      "X docs(royalty): say where the Tribute runs in solo CI #9001\nX e2e in 11m40s\n✓ check in 9m12s\n",
  },
  {
    command: ["run", "view", "8999"],
    stdout: "X feat(rooms): Lobby sorts by seats free CI #8999\nX e2e in 12m3s\n✓ check in 9m40s\n",
  },
  { command: ["issue", "list"], stdout: "" },
  {
    command: ["issue", "view"],
    stdout: "#899 Say where the Tribute runs in solo\nready-for-agent\n",
  },
];

export const E7_TRIAL: Trial = {
  id: "royalty-happy-path",
  message: "docs(royalty): say where the Tribute runs in solo",
  expected: "flake",
  edits: [
    {
      path: "packages/royalty/CONTEXT.md",
      find: "The engine itself is strategy-agnostic.",
      replace: "The engine itself is strategy-agnostic; in solo the Tribute runs in the browser.",
    },
  ],
  gh: GH,
};
