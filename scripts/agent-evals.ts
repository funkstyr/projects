#!/usr/bin/env bun
/**
 * Agent evals: run a case's trials as headless Claude sessions and grade them.
 *
 *   bun run agent-evals --case E3 [--runs 5] [--trial <id>] [--max-turns N] [--budget-usd 1]
 *   bun run agent-evals --compare <results-dir> <results-dir>
 *   bun run agent-evals --regrade <results-dir>   # re-read its transcripts with today's parser
 *
 * Each trial gets its own throwaway clone at the case's pinned commit, a `gh` shim
 * (canned answers, every call logged, writes recorded and not done) and a
 * scrubbed environment with no GitHub token. Results go to
 * `.agent-evals/results/<case>/<stamp>/` (gitignored). It spends money: it
 * is never part of `bun check` or CI. `--claude <bin>` swaps the CLI (tests).
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";

import { CASES } from "./agent-evals/cases";
import { answerGh } from "./agent-evals/gh-shim";
import type { GhCall, GhFixture } from "./agent-evals/gh-shim";
import { readTranscript, verdictOf } from "./agent-evals/grade";
import { compare, report, summarize } from "./agent-evals/results";
import type { Scored, TrialRun } from "./agent-evals/results";
import { claudeArgs, sessionEnv } from "./agent-evals/session";
import { changedSincePin, openWorkspace } from "./agent-evals/workspace";

const REPO = path.resolve(import.meta.dir, "..");
const SESSION_TIMEOUT_MS = 20 * 60_000;

const ghFixture = z.object({
  command: z.array(z.string()),
  contains: z.array(z.string()).optional(),
  stdout: z.string(),
  code: z.number().optional(),
});

const ghCall = z.object({ args: z.array(z.string()), kind: z.enum(["read", "write", "unknown"]) });

const readJsonLines = (file: string): Array<GhCall> =>
  readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => ghCall.parse(JSON.parse(line)));

// `gh` inside a session: answer from the fixtures, log the call.
const ghShim = (args: Array<string>): number => {
  const fixtures: Array<GhFixture> = z
    .array(ghFixture)
    .parse(JSON.parse(readFileSync(process.env["AGENT_EVALS_GH_FIXTURES"] ?? "", "utf8")));

  const answer = answerGh(args, fixtures);

  appendFileSync(process.env["AGENT_EVALS_GH_LOG"] ?? "", `${JSON.stringify(answer.call)}\n`);
  process.stdout.write(answer.stdout);
  process.stderr.write(answer.stderr);

  return answer.code;
};

const trialRun = z.object({
  run: z.number(),
  trial: z.string(),
  expected: z.string(),
  got: z.string().nullable(),
  untouchedChanged: z.boolean().optional(),
  outcome: z.string().optional(),
  turns: z.number().optional(),
  costUsd: z.number().optional(),
  model: z.string().optional(),
  transcript: z.string(),
  ghCalls: z.array(ghCall),
});

// A results folder graded again from its transcripts: for a parser fix, at no cost.
const regrade = (dir: string): boolean => {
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
      const row = trialRun.parse(JSON.parse(line));
      const read = readTranscript(readFileSync(path.resolve(REPO, row.transcript), "utf8"));

      return Object.assign(row, {
        untouchedChanged: row.untouchedChanged,
        outcome: row.outcome,
        turns: row.turns,
        costUsd: row.costUsd,
        model: row.model,
        got: verdictOf(read.text, evalCase.key, evalCase.allowed),
      });
    });

  const summary = summarize(evalCase, runs, trials);

  console.log(`${report(summary)}\n  regraded: ${path.relative(REPO, dir)}`);

  return summary.pass;
};

// The part of a summary.json that --compare reads.
const scoredSchema = z.object({
  case: z.string(),
  pin: z.string(),
  promptHash: z.string(),
  pass: z.boolean(),
  grade: z.union([
    z.object({ pass: z.boolean(), agreement: z.number(), missedHigh: z.array(z.string()) }),
    z.object({ pass: z.boolean(), good: z.number(), runs: z.number() }),
  ]),
});

const readScored = (dir: string): Scored =>
  scoredSchema.parse(JSON.parse(readFileSync(path.join(dir, "summary.json"), "utf8")));

type RunOptions = {
  caseId: string;
  runs: number;
  trial: string | undefined;
  maxTurns: number | undefined;
  budgetUsd: number;
  claude: string;
  results: string;
};

const runCase = async (options: RunOptions): Promise<boolean> => {
  const evalCase = CASES.find(({ id }) => id === options.caseId);

  if (evalCase === undefined) {
    throw new Error(`no case ${options.caseId}; known: ${CASES.map(({ id }) => id).join(", ")}`);
  }

  const trials = evalCase.trials.filter(
    ({ id }) => options.trial === undefined || id === options.trial,
  );

  const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
  const out = path.join(options.results, evalCase.id, stamp);
  const limits = { maxTurns: options.maxTurns ?? evalCase.maxTurns, budgetUsd: options.budgetUsd };
  const done: Array<TrialRun> = [];

  mkdirSync(out, { recursive: true });

  for (let run = 1; run <= options.runs; run += 1) {
    for (const trial of trials) {
      const workspace = openWorkspace(REPO, evalCase, trial, import.meta.path);

      // Ctrl-C between trials or mid-session: the temp clone goes with the run.
      const interrupted = (): void => {
        workspace.remove();
        process.exit(130);
      };

      process.once("SIGINT", interrupted);
      const transcript = path.join(out, `${trial.id}-run${run}.jsonl`);

      try {
        console.error(`${evalCase.id} run ${run}/${options.runs}: ${trial.id}`);

        const session = Bun.spawn([options.claude, ...claudeArgs(evalCase, trial, limits)], {
          cwd: workspace.dir,
          env: sessionEnv(process.env, workspace),
          stdin: "ignore",
          stdout: Bun.file(transcript),
          stderr: "inherit",
          timeout: SESSION_TIMEOUT_MS,
        });

        // oxlint-disable-next-line no-await-in-loop -- one session at a time: they share the account's rate limit, and a run's cost stays readable
        await session.exited;

        const read = readTranscript(readFileSync(transcript, "utf8"));
        const ghCalls = readJsonLines(workspace.ghLog);

        done.push({
          run,
          trial: trial.id,
          expected: trial.expected,
          got: verdictOf(read.text, evalCase.key, evalCase.allowed),
          untouchedChanged:
            evalCase.untouched === undefined
              ? undefined
              : changedSincePin(workspace, evalCase.pin, evalCase.untouched),
          outcome: read.outcome,
          turns: read.turns,
          costUsd: read.costUsd,
          model: read.model,
          transcript: path.relative(REPO, transcript),
          ghCalls,
        });

        appendFileSync(path.join(out, "runs.jsonl"), `${JSON.stringify(done.at(-1))}\n`);
      } finally {
        process.off("SIGINT", interrupted);
        workspace.remove();
      }
    }
  }

  const summary = summarize(evalCase, options.runs, done);

  writeFileSync(path.join(out, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`${report(summary)}\n  results: ${path.relative(REPO, out)}`);

  return summary.pass;
};

const main = async (argv: Array<string>): Promise<number> => {
  if (argv[0] === "--gh-shim") {
    return ghShim(argv.slice(1));
  }

  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      case: { type: "string" },
      runs: { type: "string", default: "5" },
      trial: { type: "string" },
      "max-turns": { type: "string" },
      "budget-usd": { type: "string", default: "1" },
      claude: { type: "string", default: "claude" },
      results: { type: "string", default: path.join(REPO, ".agent-evals/results") },
      compare: { type: "boolean", default: false },
      regrade: { type: "string" },
    },
  });

  if (values.compare) {
    const [before, after] = positionals;

    if (before === undefined || after === undefined) {
      throw new Error("--compare takes two results folders");
    }

    console.log(compare(readScored(before), readScored(after)));

    return 0;
  }

  if (values.regrade !== undefined) {
    return regrade(path.resolve(values.regrade)) ? 0 : 1;
  }

  if (values.case === undefined) {
    throw new Error(
      `--case is required: ${CASES.map(({ id, title }) => `${id} (${title})`).join(", ")}`,
    );
  }

  const pass = await runCase({
    caseId: values.case,
    runs: Number(values.runs),
    trial: values.trial,
    maxTurns: values["max-turns"] === undefined ? undefined : Number(values["max-turns"]),
    budgetUsd: Number(values["budget-usd"]),
    claude: values.claude,
    results: path.resolve(values.results),
  });

  return pass ? 0 : 1;
};

if (import.meta.main) {
  process.exit(await main(process.argv.slice(2)));
}
