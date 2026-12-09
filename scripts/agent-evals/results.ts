/**
 * What a run of one case leaves under `.agent-evals/results/<case>/<stamp>/`:
 * a JSON line per trial run, and a summary graded by the case's rule, so two
 * stamps can be compared before and after a rule change.
 */
import type { EvalCase } from "./case";
import type { GhCall } from "./gh-shim";
import { gradeChecks, gradeE3 } from "./grade";
import type { ChecksGrade, E3Grade } from "./grade";

export type TrialRun = {
  run: number;
  trial: string;
  expected: string;
  got: string | null;
  // The judge's call ("checks" cases) and why.
  ok: boolean | undefined;
  note: string | undefined;
  // The rubric score (1–5), when the case has a rubric and the grader answered.
  score: number | undefined;
  // What the session left, so --regrade can judge it again.
  changed: ReadonlyArray<string>;
  files: Readonly<Record<string, string | null>>;
  skills: ReadonlyArray<string>;
  repoSkills: ReadonlyArray<string>;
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
  grade: E3Grade | ChecksGrade;
  costUsd: number;
  ghCalls: { read: number; write: number; unknown: number };
  trials: ReadonlyArray<TrialRun>;
};

// The part of a summary that --compare reads.
export type Scored = Pick<Summary, "case" | "pin" | "promptHash" | "pass" | "grade">;

export function summarize(
  evalCase: EvalCase,
  runs: number,
  trials: ReadonlyArray<TrialRun>,
): Summary {
  const scores = trials.flatMap(({ score }) => (score === undefined ? [] : [score]));

  const grade =
    evalCase.grading === "tier"
      ? gradeE3(trials.map(({ trial, expected, got }) => ({ trial, expected, got })))
      : gradeChecks(
          trials.map(({ ok }) => ok === true),
          evalCase.rubric === undefined ? undefined : { scores, min: evalCase.rubric.min },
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

const score = (summary: Scored): string =>
  "agreement" in summary.grade
    ? `${Math.round(summary.grade.agreement * 100)}% agreement, missed high: ${summary.grade.missedHigh.join(", ") || "none"}`
    : `${summary.grade.good}/${summary.grade.runs} runs right${summary.grade.meanScore === undefined ? "" : `, mean rubric score ${summary.grade.meanScore.toFixed(1)}`}`;

export function report(summary: Summary): string {
  const rows = summary.trials.map(
    ({ run, trial, expected, got, ok, note, score: rubric, outcome, turns }) =>
      `  run ${run}  ${trial.padEnd(20)} ${(ok ?? expected === got) ? "ok  " : "MISS"} ${note ?? `expected ${expected.padEnd(6)} got ${got ?? "—"}`}${rubric === undefined ? "" : `; rubric ${rubric}`} (${outcome ?? "no result"}, ${turns ?? "?"} turns)`,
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
