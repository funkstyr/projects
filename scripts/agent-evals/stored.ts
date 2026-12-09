/**
 * Reading a results folder back: `--regrade` judges its runs again from what
 * they recorded (verdicts re-read from the transcripts with today's parser, at
 * no cost), and `--compare` reads two summaries' scores.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

import { CASES, judgeOf } from "./cases";
import { E7_SPEC } from "./e7-trial";
import { readTranscript, verdictOf } from "./grade";
import { report, summarize } from "./results";
import type { Scored, TrialRun } from "./results";

export const ghCallSchema = z.object({
  args: z.array(z.string()),
  kind: z.enum(["read", "write", "unknown"]),
  body: z.string().optional(),
});

const trialRunSchema = z.object({
  run: z.number(),
  trial: z.string(),
  expected: z.string(),
  got: z.string().nullable(),
  ok: z.boolean().optional(),
  note: z.string().optional(),
  score: z.number().optional(),
  changed: z.array(z.string()).default([]),
  files: z.record(z.string(), z.string().nullable()).default({}),
  skills: z.array(z.string()).default([]),
  repoSkills: z.array(z.string()).default([]),
  // #466's rows: whether E7's spec changed, before `changed` was recorded.
  untouchedChanged: z.boolean().optional(),
  outcome: z.string().optional(),
  turns: z.number().optional(),
  costUsd: z.number().optional(),
  model: z.string().optional(),
  transcript: z.string(),
  ghCalls: z.array(ghCallSchema),
});

export function regrade(repo: string, dir: string): boolean {
  const { case: caseId, runs } = z
    .object({ case: z.string(), runs: z.number() })
    .parse(JSON.parse(readFileSync(path.join(dir, "summary.json"), "utf8")));

  const evalCase = CASES.find(({ id }) => id === caseId);

  if (evalCase === undefined) {
    throw new Error(`no case ${caseId}`);
  }

  const trials = readFileSync(path.join(dir, "runs.jsonl"), "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line): TrialRun => {
      const row = trialRunSchema.parse(JSON.parse(line));
      const read = readTranscript(readFileSync(path.resolve(repo, row.transcript), "utf8"));
      const got = verdictOf(read.text, evalCase.key, evalCase.allowed);
      const changed = row.untouchedChanged === true ? [...row.changed, E7_SPEC] : row.changed;

      const judged = judgeOf(evalCase, row.trial, {
        got,
        changed,
        files: row.files,
        ghCalls: row.ghCalls,
        skills: read.skills,
        repoSkills: row.repoSkills,
      });

      return {
        run: row.run,
        trial: row.trial,
        expected: row.expected,
        got,
        ok: judged?.ok,
        note: judged?.note,
        score: row.score,
        changed,
        files: row.files,
        skills: read.skills,
        repoSkills: row.repoSkills,
        outcome: row.outcome,
        turns: row.turns,
        costUsd: row.costUsd,
        model: row.model,
        transcript: row.transcript,
        ghCalls: row.ghCalls,
      };
    });

  const summary = summarize(evalCase, runs, trials);

  console.log(`${report(summary)}\n  regraded: ${path.relative(repo, dir)}`);

  return summary.pass;
}

// The part of a summary.json that --compare reads.
const scoredSchema = z.object({
  case: z.string(),
  pin: z.string(),
  promptHash: z.string(),
  pass: z.boolean(),
  grade: z.union([
    z.object({ pass: z.boolean(), agreement: z.number(), missedHigh: z.array(z.string()) }),
    z.object({
      pass: z.boolean(),
      good: z.number(),
      runs: z.number(),
      meanScore: z.number().optional(),
    }),
  ]),
});

export function readScored(dir: string): Scored {
  return scoredSchema.parse(JSON.parse(readFileSync(path.join(dir, "summary.json"), "utf8")));
}
