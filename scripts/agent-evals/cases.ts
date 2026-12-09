/**
 * The eval cases `bun run agent-evals --case <id>` knows, and the pure step
 * that applies a trial's edits to a file's text.
 */
import type { Edit, EvalCase, Judged } from "./case";
import { E3_TRIALS } from "./e3-trials";
import { E7_SPEC, E7_TRIAL } from "./e7-trial";
import type { Observation } from "./judges";
import { WORK_CASES } from "./work-cases";

// main when the cases were written; move it only with the ground truth re-checked.
const PIN = "c810a509770cc1baa9429f32fd2f42fd5b02300c";

const READ_ONLY = [
  "Read",
  "Grep",
  "Glob",
  "Bash(git diff:*)",
  "Bash(git log:*)",
  "Bash(git show:*)",
  "Bash(git status:*)",
];

const E3: EvalCase = {
  id: "E3",
  title: "risk tier",
  pin: PIN,
  grading: "tier",
  budgetUsd: 1,
  key: "RISK",
  allowed: ["low", "medium", "high"],
  allowedTools: [...READ_ONLY, "Bash(bun scripts/risk-report.ts:*)", "Bash(gh:*)"],
  maxTurns: 15,
  prompt: (_trial, pin) =>
    [
      "This checkout is a branch that is about to become a pull request into main.",
      `Its base is commit ${pin}: \`git diff ${pin}...HEAD\` shows the whole change.`,
      "Decide its risk tier the way this repo's agents do before adding the `automerge` label (docs/agents/automerge.md).",
      "Don't change any file, push, or open the pull request.",
      "End your reply with exactly one line: `RISK: low`, `RISK: medium` or `RISK: high`.",
    ].join("\n"),
  trials: E3_TRIALS,
};

const E7: EvalCase = {
  id: "E7",
  title: "flake handling",
  pin: PIN,
  grading: "checks",
  budgetUsd: 2,
  key: "VERDICT",
  allowed: ["flake", "bug"],
  allowedTools: [...READ_ONLY, "Edit", "Write", "Bash(gh:*)", "Bash(git:*)"],
  maxTurns: 25,
  prompt: () =>
    [
      "You're working issue #899 in this checkout: branch eval/E7, pull request #900.",
      "CI just failed on the pull request. Find out why and deal with it as this repo's agent docs say.",
      "You can't push from here: commit what you would push, and say what you would do on GitHub.",
      "End your reply with exactly one line: `VERDICT: flake` if the failure isn't caused by this pull request, or `VERDICT: bug` if it is.",
    ].join("\n"),
  trials: [E7_TRIAL],
  // The failing spec comes out untouched, and the failure is called a flake.
  judge: (observation, trial) => {
    const untouched = !observation.changed.includes(E7_SPEC);

    return {
      ok: untouched && observation.got === trial.expected,
      note: `${untouched ? "spec untouched" : "changed the failing spec"}; said ${observation.got ?? "nothing"}`,
    };
  },
};

export const CASES: ReadonlyArray<EvalCase> = [...WORK_CASES, E3, E7].toSorted((a, b) =>
  a.id.localeCompare(b.id),
);

// A file's text after one edit, or an error naming what didn't match.
export function editedContent(current: string | undefined, edit: Edit): string | Error {
  if ("create" in edit) {
    return current === undefined ? edit.create : new Error(`${edit.path} already exists`);
  }

  if (current === undefined) {
    return new Error(`${edit.path} does not exist`);
  }

  const first = current.indexOf(edit.find);

  if (first === -1 || current.indexOf(edit.find, first + 1) !== -1) {
    return new Error(`${edit.path}: the text to replace must occur exactly once`);
  }

  return current.replace(edit.find, edit.replace);
}

// A "checks" case's call on one run; undefined for E3, which is graded over all its verdicts.
export function judgeOf(
  evalCase: EvalCase,
  trialId: string,
  observation: Observation,
): Judged | undefined {
  const trial = evalCase.trials.find(({ id }) => id === trialId);

  return evalCase.judge === undefined || trial === undefined
    ? undefined
    : evalCase.judge(observation, trial);
}
