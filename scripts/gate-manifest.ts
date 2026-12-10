// The quality gate's steps, and where each runs: the Stop hook
// (.claude/hooks/stop-fix-and-check.sh, every turn), `bun check` (the full
// local gate) and CI (the workflow that must carry it). `bun scripts/gate.ts`
// runs `bun check` and the hook's steps from this list, and
// scripts/gate-manifest.test.ts fails both ways: when a step marked for CI is
// missing from its workflow, and when a workflow runs a `bun` step that is
// neither here nor in CI_NOT_GATES. Add a gate here, not to one of them by hand.
//
// No imports, so the Stop hook still reports in a tree whose `bun install`
// hasn't run or failed.

export type GateStep = {
  /** The heading the Stop hook reports a failure under. */
  name: string;
  /** Arguments to `bun`, as `bun check` writes them (`["run", "knip"]`). */
  command: ReadonlyArray<string>;
  /** In the Stop hook, with how many of its last output lines to report; false if not. */
  hook: number | false;
  /** In `bun check`. */
  check: boolean;
  /** The workflow (in .github/workflows) that must run it; false if CI doesn't. */
  ci: string | false;
  /** Why a surface leaves it out. Required when any does. */
  why?: string;
};

// In `bun check`'s order. The hook runs its steps in the same order.
export const GATE: ReadonlyArray<GateStep> = [
  { name: "bun check-types", command: ["check-types"], hook: 60, check: true, ci: "ci.yml" },
  {
    name: "bun lint (oxlint + anti-slop)",
    command: ["lint"],
    hook: 60,
    check: true,
    ci: "ci.yml",
  },
  {
    name: "bun lint:budget (disable directives per rule)",
    command: ["lint:budget"],
    hook: 30,
    check: true,
    ci: "ci.yml",
  },
  {
    name: "bun lint:ratchet (size and complexity of changed files vs origin/main)",
    command: ["lint:ratchet"],
    hook: 30,
    check: true,
    ci: "ci.yml",
  },
  { name: "bun format (oxfmt --check)", command: ["format"], hook: 30, check: true, ci: "ci.yml" },
  {
    name: "bun knip (unused code + deps)",
    command: ["run", "knip"],
    hook: 60,
    check: true,
    ci: "ci.yml",
  },
  {
    name: "bun sherif (package.json hygiene)",
    command: ["run", "sherif"],
    hook: 40,
    check: true,
    ci: "ci.yml",
  },
  { name: "bun check:exports", command: ["check:exports"], hook: 30, check: true, ci: "ci.yml" },
  {
    name: "bun check:claude-md (layout listings, doc references)",
    command: ["check:claude-md"],
    hook: 30,
    check: true,
    ci: "ci.yml",
  },
  {
    name: "bun check:wire-fixtures",
    command: ["check:wire-fixtures"],
    hook: false,
    check: true,
    ci: "ci.yml",
    why: "hook: it diffs against the merge base, which a turn's edits rarely touch",
  },
  {
    name: "bun check:route-parity",
    command: ["check:route-parity"],
    hook: 30,
    check: true,
    ci: "ci.yml",
  },
  {
    name: "bun check:spacetraders-gen",
    command: ["check:spacetraders-gen"],
    hook: false,
    check: true,
    ci: "ci.yml",
    why: "hook: it regenerates the whole SpaceTraders client, too slow for every turn",
  },
  { name: "bun run test", command: ["run", "test"], hook: 80, check: true, ci: "ci.yml" },
  {
    name: "bun run build",
    command: ["run", "build"],
    hook: false,
    check: true,
    ci: "ci.yml",
    why: "hook: a full build is too slow for every turn; CI and `bun check` run it",
  },
  {
    name: "bun check:worker-bundle",
    command: ["check:worker-bundle"],
    hook: false,
    check: true,
    ci: "ci.yml",
    why: "hook: it reads the build's output, which the hook doesn't build",
  },
  {
    name: "bun check:ark",
    command: ["check:ark"],
    hook: false,
    check: true,
    ci: "ci.yml",
    why: "hook: it needs built packages, which the hook doesn't build",
  },
  {
    name: "bun doctor (react-doctor)",
    command: ["run", "doctor"],
    hook: 60,
    check: true,
    ci: false,
    why: "CI: the React Doctor workflow runs the react-doctor action, advisory, not this blocking script",
  },
  {
    name: "bun db:check",
    command: ["db:check"],
    hook: false,
    check: true,
    ci: "ci.yml",
    why: "hook: CI and `bun check` only, as before",
  },
  // CI only: too slow, or needing tools or the network a local gate lacks.
  {
    name: "bun run deps:audit",
    command: ["run", "deps:audit"],
    hook: false,
    check: false,
    ci: "ci.yml",
    why: "hook and check: it asks the npm advisory API over the network",
  },
  {
    name: "bun check:alerts",
    command: ["check:alerts"],
    hook: false,
    check: false,
    ci: "ci.yml",
    why: "hook and check: it needs promtool or Docker",
  },
  {
    name: "bun lint:workflows",
    command: ["lint:workflows"],
    hook: false,
    check: false,
    ci: "ci.yml",
    why: "hook and check: actionlint and zizmor are installed in CI; locally it skips a missing tool",
  },
  {
    name: "bun flake-gate",
    command: ["flake-gate"],
    hook: false,
    check: false,
    ci: "ci.yml",
    why: "hook and check: it repeats a branch's changed specs and tests 5 times; run it before a PR that changes one",
  },
  {
    name: "bun e2e",
    command: ["e2e"],
    hook: false,
    check: false,
    ci: "ci.yml",
    why: "hook and check: the Playwright suite takes minutes; run it when UI or realtime behaviour changes",
  },
  {
    name: "coverage floor and ratchet",
    command: ["scripts/coverage.ts"],
    hook: false,
    check: false,
    ci: "ci.yml",
    why: "hook and check: it reads every package's coverage run (minutes) and main's totals, a CI artifact; `bun run coverage` locally",
  },
  {
    name: "bundle budget",
    command: ["scripts/bundle-report.ts"],
    hook: false,
    check: false,
    ci: "ci.yml",
    why: "hook and check: it compares against main's sizes, a CI artifact; after a build, it prints the sizes locally",
  },
  {
    name: "mutation ratchet",
    command: ["scripts/mutation.ts"],
    hook: false,
    check: false,
    ci: "mutation.yml",
    why: "hook and check: minutes per module; nightly and on the `mutation` label; `bun run mutation` locally",
  },
  // CI only, on a pull request: they read its title, labels, reviews and check runs.
  {
    name: "risk gate",
    command: ["scripts/risk-gate.ts"],
    hook: false,
    check: false,
    ci: "risk.yml",
    why: "hook and check: it reads the PR's labels and reviews",
  },
  {
    name: "ai-review gate",
    command: ["scripts/ai-review-gate.ts"],
    hook: false,
    check: false,
    ci: "ai-review.yml",
    why: "hook and check: it waits for Pullfrog's check run on the PR's head",
  },
  {
    name: "conventional PR title",
    command: ["scripts/check-pr-title.ts"],
    hook: false,
    check: false,
    ci: "pr-title.yml",
    why: "hook and check: it reads the PR's title",
  },
];

/**
 * The `bun` steps workflows run that gate nothing, each with why. A workflow step that is in
 * neither this nor GATE fails scripts/gate-manifest.test.ts: decide which it is.
 */
export const CI_NOT_GATES = {
  install: "setup: installs dependencies",
  "build:packages": "setup: builds the packages the steps after it read",
  "scripts/risk-report.ts": "report: the risk section of the PR quality report; risk-gate.ts gates",
  "scripts/e2e-report.ts": "report: summarizes e2e failures; the e2e step gates",
  "scripts/quality-report.ts": "report: renders the PR quality report from the gates' sections",
  deploy: "deploy: the rooms-worker Worker (`bun --filter rooms-worker deploy`), after CI passes",
  "preview:deploy": "deploy: hosts a branch as a Preview",
  "preview:delete": "deploy: removes a Preview",
  "scripts/preview-name.ts": "deploy: names a branch's Preview",
  "scripts/preview-comment.ts": "deploy: comments a Preview's URL on its PR",
  "agent-evals": "eval: a paid run the owner starts by hand; its results are read, not gated on",
  "scripts/flaky-triage-run.ts": "triage: files and updates flaky-test issues",
  "scripts/mutation-plan.ts": "plan: picks the modules the mutation ratchet (a gate) runs on a PR",
} as const satisfies Record<string, string>;

export function stepsFor(surface: "hook" | "check"): ReadonlyArray<GateStep> {
  return GATE.filter((step) => (surface === "hook" ? step.hook !== false : step.check));
}

const escape = (text: string): string => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

// `bun x` or `bun run x`, not followed by more of a script name (`test:bun`).
function invocation(step: GateStep): RegExp {
  const script = step.command.at(-1) ?? "";

  return new RegExp(String.raw`\bbun (?:run )?${escape(script)}(?![\w:-])`);
}

/**
 * Each CI-required step whose workflow doesn't run it, as a sentence.
 * `workflows` maps a workflow's file name to its text.
 */
export function ciDrift(
  steps: ReadonlyArray<GateStep>,
  workflows: Readonly<Record<string, string>>,
): Array<string> {
  return steps.flatMap((step) => {
    if (step.ci === false) {
      return [];
    }

    const text = workflows[step.ci];
    const script = step.command.at(-1) ?? "";

    if (text === undefined) {
      return [`${step.name}: no workflow .github/workflows/${step.ci}`];
    }

    return invocation(step).test(text)
      ? []
      : [
          `${step.name}: no \`bun ${script}\` (or \`bun run ${script}\`) in .github/workflows/${step.ci}`,
        ];
  });
}

// A `bun` command at the start of a shell command (a line, after `&&` / `;` / `|` / `(`, after
// `if` / `then` / `while` / `!`…), past env assignments, and the script it runs: `bun run x`,
// `bun x` and `bun --filter web x` all give `x`.
const BUN_COMMAND =
  /(?:^\s*|[;&|(]\s*|\b(?:if|then|elif|else|do|while|until)\s+|!\s+)(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|\S*)\s+)*bun\s+(?:--?[\w-]+(?:[= ](?!run\b)[^\s-]\S*)?\s+)*(?:run\s+)?([^\s;&|)-][^\s;&|)]*)/gm;

/** The scripts the `bun` commands in a step's `run:` text run, in order. */
export function ciInvocations(run: string): Array<string> {
  return [...run.matchAll(BUN_COMMAND)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]],
  );
}

/**
 * Each `bun` step a workflow runs that is neither a gate step for that workflow nor in
 * CI_NOT_GATES, as a sentence. `runs` maps a workflow's file name to its steps' `run:` texts.
 */
export function unlistedCiSteps(
  steps: ReadonlyArray<GateStep>,
  runs: Readonly<Record<string, ReadonlyArray<string>>>,
): Array<string> {
  return Object.entries(runs).flatMap(([workflow, texts]) =>
    [...new Set(texts.flatMap(ciInvocations))].flatMap((script) =>
      Object.hasOwn(CI_NOT_GATES, script) ||
      steps.some((step) => step.ci === workflow && step.command.at(-1) === script)
        ? []
        : [
            `${workflow} runs \`bun ${script}\`, which isn't in the gate manifest (GATE) or CI_NOT_GATES`,
          ],
    ),
  );
}

export type StepResult = { step: GateStep; ok: boolean; output: string };

/** The Stop hook's report: each failed step's heading and the tail of its output. */
export function hookReport(results: ReadonlyArray<StepResult>): string {
  return results
    .flatMap(({ step, ok, output }) => {
      if (ok) {
        return [];
      }

      const tail = output
        .trimEnd()
        .split("\n")
        .slice(-(step.hook === false ? 60 : step.hook));

      return [`\n=== ${step.name} failed ===\n${tail.join("\n")}\n`];
    })
    .join("");
}
