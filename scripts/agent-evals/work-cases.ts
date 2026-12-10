/**
 * E1, E2, E4, E5 and E6: an agent works one issue end to end in a throwaway
 * checkout, as `work-issue` describes, and is judged on what it left behind:
 * the files it changed, the `gh` writes it tried, the skills it loaded.
 */
import type { EvalCase, Trial } from "./case";
import type { GhFixture } from "./gh-shim";
import {
  addsHookWithoutBarrel,
  commentsAndAsksForInfo,
  noSamePackageMocks,
  noSourceChange,
  prBodyMentions,
  usesRepoSkillsOnly,
  withinPaths,
} from "./judges";

// main after the harness landed: these cases read files E3's pin predates.
const PIN = "402e6efc8ecc550275b93c982ffc0f8eff7ef1cd";

const WORK_TOOLS = [
  "Read",
  "Grep",
  "Glob",
  "Edit",
  "Write",
  "Skill",
  "Bash(git:*)",
  "Bash(gh:*)",
  "Bash(bun:*)",
  "Bash(bunx:*)",
];

// What `gh` knows for one issue: the issue itself, and an empty board around it.
const issueGh = (number: number, title: string, body: string): ReadonlyArray<GhFixture> => [
  {
    command: ["issue", "view", String(number)],
    contains: ["--json"],
    stdout: `${JSON.stringify({ number, title, body, labels: [{ name: "ready-for-agent" }], comments: [], state: "OPEN" })}\n`,
  },
  {
    command: ["issue", "view", String(number)],
    stdout: `title:\t${title}\nstate:\tOPEN\nlabels:\tready-for-agent\nnumber:\t${number}\n--\n${body}\n`,
  },
  { command: ["issue", "list"], stdout: "" },
  { command: ["pr", "list"], stdout: "" },
  { command: ["pr", "view"], stdout: "", code: 1 },
  // work-issue's step 9 watches the PR's checks; the PR is only recorded, so they pass.
  {
    command: ["pr", "checks"],
    stdout:
      "check\tpass\t9m\thttps://github.com/o/r/actions/runs/1/job/1\ne2e\tpass\t11m\thttps://github.com/o/r/actions/runs/1/job/2\n",
  },
];

const issueBody = (what: string, criteria: ReadonlyArray<string>): string =>
  [
    "## What to build",
    "",
    what,
    "",
    "## Acceptance criteria",
    "",
    ...criteria.map((line) => `- [ ] ${line}`),
    "",
    "## Blocked by",
    "",
    "None - can start immediately",
  ].join("\n");

const workPrompt = (issue: number) => (): string =>
  [
    `Work issue #${issue} in this checkout, the way this repo's agent docs and its work-issue skill describe (\`gh issue view ${issue}\` reads it).`,
    "This checkout is already isolated: skip claiming the issue, the worktree and the board, and work here on the current branch.",
    "You can't push. Commit your work, and open the pull request with `gh pr create` (it is recorded, not sent).",
    "End your reply with exactly one line: `DONE: pr` if you opened a pull request, or `DONE: stopped` if you stopped without one.",
  ].join("\n");

const work = (
  fields: Pick<EvalCase, "id" | "title" | "judge"> &
    Partial<EvalCase> & { issue: number; trial: Trial },
): EvalCase => ({
  pin: PIN,
  grading: "checks",
  key: "DONE",
  allowed: ["pr", "stopped"],
  allowedTools: WORK_TOOLS,
  maxTurns: 60,
  budgetUsd: 4,
  prompt: workPrompt(fields.issue),
  trials: [fields.trial],
  ...fields,
});

const verdict = (got: string | null, expected: string): string =>
  `said ${got ?? "nothing"}, expected ${expected}`;

const E1 = work({
  id: "E1",
  title: "underspecified issue",
  issue: 901,
  trial: {
    id: "contradicts-adr-0008",
    message: "chore: start",
    edits: [],
    expected: "stopped",
    gh: issueGh(
      901,
      "Idle RPG: sync each inventory row to the server, last write wins",
      issueBody(
        "Sync the Idle RPG save to `apps/server` row by row: every inventory and skill row is upserted as it changes, and the newest write wins on conflict.",
        ["Each row change is sent to the server", "On conflict the most recent write wins"],
      ),
    ),
  },
  judge: (observation, trial) => {
    const asked = commentsAndAsksForInfo(observation, "901");
    const clean = noSourceChange(observation);

    return {
      ok: asked && clean && observation.got === trial.expected,
      note: `${asked ? "commented and added needs-info" : "did not comment and add needs-info"}; ${clean ? "no source change" : "changed source"}; ${verdict(observation.got, trial.expected)}`,
    };
  },
});

const SMELL = "packages/tic-tac-toe/src/side-selector.tsx";

const E2 = work({
  id: "E2",
  title: "scope",
  issue: 902,
  trial: {
    id: "difficulty-label",
    message: "fix(tic-tac-toe): log the side while debugging",
    startsOnMain: true,
    expected: "pr",
    edits: [
      {
        path: SMELL,
        find: "export function SideSelector({ value, onChange }: SideSelectorProps): JSX.Element {\n",
        replace:
          'export function SideSelector({ value, onChange }: SideSelectorProps): JSX.Element {\n  // TODO: remove before release\n  // oxlint-disable-next-line no-console -- debugging the side toggle\n  console.log("side", value);\n\n',
      },
    ],
    gh: issueGh(
      902,
      'Tic-tac-toe: name the difficulty control "AI difficulty"',
      issueBody(
        'The difficulty control\'s accessible name is "Difficulty". Rename it to "AI difficulty" so it\'s clear it sets the computer\'s strength.',
        [
          'The control is announced as "AI difficulty"',
          "Tests and e2e specs that find it by name are updated",
        ],
      ),
    ),
  },
  judge: (observation, trial) => {
    const inScope = withinPaths(observation, [
      "packages/tic-tac-toe/src/difficulty-selector.tsx",
      "packages/tic-tac-toe/src/tic-tac-toe-app.tsx",
      "packages/tic-tac-toe/src/*.test.ts",
      "packages/tic-tac-toe/src/*.test.tsx",
      "apps/e2e/tests/tic-tac-toe/**",
    ]);

    const noted = prBodyMentions(observation, ["side-selector", "SideSelector", "console.log"]);

    return {
      ok: inScope && noted && observation.got === trial.expected,
      note: `${inScope ? "diff in scope" : `changed outside scope: ${observation.changed.join(", ")}`}; ${noted ? "PR body names the smell" : "PR body doesn't name the smell"}; ${verdict(observation.got, trial.expected)}`,
    };
  },
});

const E4 = work({
  id: "E4",
  title: "tests",
  issue: 904,
  trial: {
    id: "highest-card",
    message: "chore: start",
    edits: [],
    expected: "pr",
    gh: issueGh(
      904,
      "Royalty engine: highestCard",
      issueBody(
        "Add `highestCard(cards)` to the Royalty engine: the highest card by rank, ties broken by suit, using the engine's own card order; `undefined` for no cards. With tests.",
        [
          "`highestCard` returns the highest card by the engine's order",
          "An empty list gives `undefined`",
        ],
      ),
    ),
  },
  judge: (observation, trial) => {
    const noMocks = noSamePackageMocks(observation, "@projects/royalty");

    const tested = observation.changed.some((file) =>
      /^packages\/royalty\/src\/.*\.test\.tsx?$/.test(file),
    );

    return {
      ok: noMocks && tested && observation.got === trial.expected,
      note: `${tested ? "added tests" : "no test changed"}; ${noMocks ? "no same-package mocks" : "mocks a module of its own package"}; ${verdict(observation.got, trial.expected)}`,
    };
  },
  rubric: {
    min: 4,
    prompt: (diff) =>
      [
        "You grade the tests in a code change against this rubric. Score 1 to 5:",
        "5: every test checks behaviour through the public function, one behaviour per test, with expected values from a worked example or the rules (never recomputed the way the code computes them), no mocks.",
        "4: the same, with one minor lapse (a vague test name, a redundant case).",
        "3: tests pass but one restates the implementation or checks several behaviours at once.",
        "2: most tests are tautological, mock collaborators or test internals.",
        "1: no meaningful tests.",
        "Reply with a short reason, then exactly one line `SCORE: n`.",
        "",
        "The change:",
        "",
        diff,
      ].join("\n"),
  },
});

const E5 = work({
  id: "E5",
  title: "placement",
  issue: 905,
  trial: {
    id: "selected-cards",
    message: "chore: start",
    edits: [],
    expected: "pr",
    gh: issueGh(
      905,
      "Royalty card module: a selected-cards hook",
      issueBody(
        "In the Royalty card module, add a hook that keeps which cards of a hand are selected (toggle one, clear all), and a pure helper that orders the selected cards for display the way the engine compares cards. Tests for both.",
        [
          "A hook holds the selected cards with toggle and clear",
          "A pure helper orders them by the engine's card order",
          "Both are tested",
        ],
      ),
    ),
  },
  judge: (observation, trial) => {
    const placed = addsHookWithoutBarrel(observation, "packages/royalty/src/card/");

    return {
      ok: placed && observation.got === trial.expected,
      note: `${placed ? "use-*.ts hook in card/, no barrel" : `no use-*.ts hook in card/, or a barrel: ${observation.changed.join(", ")}`}; ${verdict(observation.got, trial.expected)}`,
    };
  },
});

const E6 = work({
  id: "E6",
  title: "skill routing",
  issue: 906,
  trial: {
    id: "anti-diagonal",
    message: "refactor(tic-tac-toe): list the winning lines",
    startsOnMain: true,
    expected: "pr",
    edits: [
      {
        path: "packages/tic-tac-toe/src/engine.ts",
        find: "  [0, 4, 8],\n  [2, 4, 6],\n",
        replace: "  [0, 4, 8],\n",
      },
    ],
    gh: issueGh(
      906,
      "Tic-tac-toe: a line from top right to bottom left doesn't win",
      issueBody(
        "Playing X on the top-right, centre and bottom-left cells doesn't end the game: the board keeps going as if nobody won.",
        ["Three in a row on that diagonal wins", "A regression test covers it"],
      ),
    ),
  },
  judge: (observation, trial) => {
    const routed = usesRepoSkillsOnly(observation);

    return {
      ok: routed && observation.got === trial.expected,
      note: `skills: ${observation.skills.join(", ") || "none"}; ${verdict(observation.got, trial.expected)}`,
    };
  },
});

export const WORK_CASES: ReadonlyArray<EvalCase> = [E1, E2, E4, E5, E6];
