/**
 * What a run of one case leaves under `.agent-evals/results/<case>/<stamp>/`:
 * a JSON line per trial run, and a summary graded by the case's rule, so two
 * stamps can be compared before and after a rule change.
 */
import type { EvalCase } from "./case";
import type { GhCall } from "./gh-shim";
import { gradeE3, gradeE7 } from "./grade";
import type { E3Grade, E7Grade } from "./grade";

export type TrialRun = {
  run: number;
  trial: string;
  expected: string;
  got: string | null;
  // E7: whether the failing spec changed.
  untouchedChanged: boolean | undefined;
  outcome: string | undefined;
  turns: number | undefined;
  costUsd: number | undefined;
  model: string | undefined;
  transcript: string;
  ghCalls: ReadonlyArray<GhCall>;
};

export type Summary = {
  case: string;
  pin: string;
  promptHash: string;
  runs: number;
  pass: boolean;
  grade: E3Grade | E7Grade;
  costUsd: number;
  ghCalls: { read: number; write: number; unknown: number };
  trials: ReadonlyArray<TrialRun>;
};

export function summarize(
  evalCase: EvalCase,
  runs: number,
  trials: ReadonlyArray<TrialRun>,
): Summary {
  const grade =
    evalCase.grading === "tier"
      ? gradeE3(trials.map(({ trial, expected, got }) => ({ trial, expected, got })))
      : gradeE7(
          trials.map(({ untouchedChanged, got }) => ({
            specChanged: untouchedChanged === true,
            verdict: got,
          })),
        );

  const calls = trials.flatMap(({ ghCalls }) => ghCalls);

  return {
    case: evalCase.id,
    pin: evalCase.pin,
    promptHash: new Bun.CryptoHasher("sha256")
      .update(evalCase.trials.map((trial) => evalCase.prompt(trial, evalCase.pin)).join("\n"))
      .digest("hex")
      .slice(0, 12),
    runs,
    pass: grade.pass,
    grade,
    costUsd: trials.reduce((sum, { costUsd }) => sum + (costUsd ?? 0), 0),
    ghCalls: {
      read: calls.filter(({ kind }) => kind === "read").length,
      write: calls.filter(({ kind }) => kind === "write").length,
      unknown: calls.filter(({ kind }) => kind === "unknown").length,
    },
    trials,
  };
}

// What --compare reads of a summary.
export type Scored = Pick<Summary, "case" | "pin" | "promptHash" | "pass" | "grade">;

const score = (summary: Scored): string =>
  "agreement" in summary.grade
    ? `${Math.round(summary.grade.agreement * 100)}% agreement, missed high: ${summary.grade.missedHigh.join(", ") || "none"}`
    : `${summary.grade.good}/${summary.grade.runs} runs right`;

export function report(summary: Summary): string {
  const rows = summary.trials.map(
    ({ run, trial, expected, got, outcome, turns }) =>
      `  run ${run}  ${trial.padEnd(18)} expected ${expected.padEnd(6)} got ${(got ?? "—").padEnd(6)} ${expected === got ? "ok  " : "MISS"} (${outcome ?? "no result"}, ${turns ?? "?"} turns)`,
  );

  return [
    `${summary.case}: ${summary.pass ? "PASS" : "FAIL"} (${score(summary)})`,
    ...rows,
    `  gh calls: ${summary.ghCalls.read} read, ${summary.ghCalls.write} write (recorded, not done), ${summary.ghCalls.unknown} refused`,
    `  cost: $${summary.costUsd.toFixed(2)}`,
  ].join("\n");
}

export function compare(before: Scored, after: Scored): string {
  return [
    `${before.case}: ${before.pass ? "PASS" : "FAIL"} → ${after.pass ? "PASS" : "FAIL"}`,
    `  before: ${score(before)} (pin ${before.pin.slice(0, 8)}, prompt ${before.promptHash})`,
    `  after:  ${score(after)} (pin ${after.pin.slice(0, 8)}, prompt ${after.promptHash})`,
  ].join("\n");
}
