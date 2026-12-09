/**
 * What an eval case is: the commit every trial starts from, the branch each
 * trial makes on top of it, the canned GitHub it sees, the prompt, and how a
 * run is graded: E3 by its closing verdict against hand-labelled ground truth,
 * the rest by a judge of what the session left behind.
 */
import type { GhFixture } from "./gh-shim";
import type { Observation } from "./judges";

export type Edit =
  | { path: string; find: string; replace: string }
  | { path: string; create: string };

export type Trial = {
  id: string;
  // The commit message the trial's edits are committed with.
  message: string;
  edits: ReadonlyArray<Edit>;
  // The verdict a right answer gives: the hand-labelled ground truth.
  expected: string;
  // The edits are the state of `main` the agent starts from (a planted bug or smell), not a
  // branch for it to review: `main` moves to them, and the agent's own changes are the diff.
  startsOnMain?: boolean;
  gh?: ReadonlyArray<GhFixture>;
};

// A judge's call on one run, and why.
export type Judged = { ok: boolean; note: string };

export type EvalCase = {
  id: string;
  title: string;
  // Every trial starts here, so a before/after comparison holds when the rules move.
  pin: string;
  // "tier": E3's agreement rule over every verdict; "checks": `judge` per run, 4 in 5 right.
  grading: "tier" | "checks";
  judge?: (observation: Observation, trial: Trial) => Judged;
  // A model-graded score per run (1–5) whose mean must reach `min`; scripted checks come first.
  rubric?: { prompt: (diff: string) => string; min: number };
  // The closing `KEY: value` line the prompt asks for, and its allowed values.
  key: string;
  allowed: ReadonlyArray<string>;
  // Tools the headless session may use, on top of the checkout's own `permissions.allow` (as a
  // real agent there has); anything else is denied, not asked. The checkout is a throwaway clone.
  allowedTools: ReadonlyArray<string>;
  maxTurns: number;
  // Each session's spending cap, unless --budget-usd says otherwise.
  budgetUsd: number;
  prompt: (trial: Trial, pin: string) => string;
  trials: ReadonlyArray<Trial>;
};
