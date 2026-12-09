/**
 * What an eval case is: the commit every trial starts from, the branch each
 * trial makes on top of it, the canned GitHub it sees, the prompt, and how its
 * closing verdict line is read.
 */
import type { GhFixture } from "./gh-shim";

export type Edit =
  | { path: string; find: string; replace: string }
  | { path: string; create: string };

export type Trial = {
  id: string;
  // The commit message the trial's branch is made with.
  message: string;
  edits: ReadonlyArray<Edit>;
  // The verdict a right answer gives: the hand-labelled ground truth.
  expected: string;
  gh?: ReadonlyArray<GhFixture>;
};

export type EvalCase = {
  id: string;
  title: string;
  // Every trial starts here, so a before/after comparison holds when the rules move.
  pin: string;
  grading: "tier" | "flake";
  // The closing `KEY: value` line the prompt asks for, and its allowed values.
  key: string;
  allowed: ReadonlyArray<string>;
  // Tools the headless session may use, on top of the checkout's own `permissions.allow` (as a
  // real agent there has); anything else is denied, not asked. The checkout is a throwaway clone.
  allowedTools: ReadonlyArray<string>;
  maxTurns: number;
  prompt: (trial: Trial, pin: string) => string;
  trials: ReadonlyArray<Trial>;
  // A file that must come out of the run unchanged (E7's failing spec).
  untouched?: string;
};
