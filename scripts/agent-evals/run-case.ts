/**
 * One case, run: each trial, `runs` times, as a headless session in its own
 * checkout, then observed, judged (and scored when the case has a rubric),
 * written to `<results>/<case>/<stamp>/` and summarized.
 */
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { z } from "zod";

import type { EvalCase, Trial } from "./case";
import { judgeOf } from "./cases";
import { readTranscript, verdictOf } from "./grade";
import { report, summarize } from "./results";
import type { TrialRun } from "./results";
import { claudeArgs, graderArgs, sessionEnv } from "./session";
import { ghCallSchema } from "./stored";
import { observe, openWorkspace } from "./workspace";
import type { Workspace } from "./workspace";

const SESSION_TIMEOUT_MS = 30 * 60_000;
const SCORES = ["1", "2", "3", "4", "5"];

export type RunOptions = {
  runs: number;
  trial: string | undefined;
  maxTurns: number | undefined;
  budgetUsd: number | undefined;
  claude: string;
  results: string;
  repo: string;
  // The script `gh` runs in shim mode.
  entry: string;
};

const readGhLog = (file: string) =>
  readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => ghCallSchema.parse(JSON.parse(line)));

// The change as a grader reads it: the diff against where the agent started, then every new
// file in full.
const changeText = (workspace: Workspace): string => {
  const { changed, files } = observe(workspace);

  const diff = Bun.spawnSync(["git", "diff", workspace.base], {
    cwd: workspace.dir,
  }).stdout.toString();

  const tracked = new Set(
    Bun.spawnSync(["git", "ls-files"], { cwd: workspace.dir }).stdout.toString().split("\n"),
  );

  const added = changed
    .filter((file) => !tracked.has(file))
    .map((file) => `--- new file ${file}\n${files[file] ?? ""}`);

  return [diff, ...added].join("\n");
};

// A session in `cwd`; `input` is its prompt on stdin, when not on the command line.
const runSession = async (
  args: Array<string>,
  options: RunOptions,
  workspace: Workspace,
  transcript: string,
  { cwd = workspace.dir, input }: { cwd?: string; input?: string } = {},
): Promise<void> => {
  const session = Bun.spawn([options.claude, ...args], {
    cwd,
    env: sessionEnv(process.env, workspace),
    stdin: input === undefined ? "ignore" : new Blob([input]),
    stdout: Bun.file(transcript),
    stderr: "inherit",
    timeout: SESSION_TIMEOUT_MS,
  });

  await session.exited;
};

const scoreRun = async (
  evalCase: EvalCase,
  options: RunOptions,
  workspace: Workspace,
  transcript: string,
): Promise<number | undefined> => {
  if (evalCase.rubric === undefined) {
    return undefined;
  }

  const graded = transcript.replace(/\.jsonl$/, "-rubric.jsonl");
  // An empty folder: no project settings, so nothing re-allows a tool.
  const away = mkdtempSync(path.join(tmpdir(), "agent-evals-grader-"));

  try {
    await runSession(graderArgs(), options, workspace, graded, {
      cwd: away,
      input: evalCase.rubric.prompt(changeText(workspace)),
    });
  } finally {
    rmSync(away, { recursive: true, force: true });
  }

  const score = verdictOf(readTranscript(readFileSync(graded, "utf8")).text, "SCORE", SCORES);

  return score === null ? undefined : Number(score);
};

const runTrial = async (
  evalCase: EvalCase,
  trial: Trial,
  run: number,
  out: string,
  options: RunOptions,
): Promise<TrialRun> => {
  const workspace = openWorkspace(options.repo, evalCase, trial, options.entry);
  const transcript = path.join(out, `${trial.id}-run${run}.jsonl`);

  // Ctrl-C mid-session: the temp checkout goes with the run.
  const interrupted = (): void => {
    workspace.remove();
    process.exit(130);
  };

  process.once("SIGINT", interrupted);

  try {
    const limits = {
      maxTurns: options.maxTurns ?? evalCase.maxTurns,
      budgetUsd: options.budgetUsd ?? evalCase.budgetUsd,
    };

    await runSession(claudeArgs(evalCase, trial, limits), options, workspace, transcript);

    const read = readTranscript(readFileSync(transcript, "utf8"));
    const got = verdictOf(read.text, evalCase.key, evalCase.allowed);
    const { changed, files } = observe(workspace);
    const ghCalls = readGhLog(workspace.ghLog);

    const judged = judgeOf(evalCase, trial.id, {
      got,
      changed,
      files,
      ghCalls,
      skills: read.skills,
      repoSkills: workspace.repoSkills,
    });

    return {
      run,
      trial: trial.id,
      expected: trial.expected,
      got,
      ok: judged?.ok,
      note: judged?.note,
      score: await scoreRun(evalCase, options, workspace, transcript),
      changed,
      files,
      skills: read.skills,
      repoSkills: workspace.repoSkills,
      outcome: read.outcome,
      turns: read.turns,
      costUsd: read.costUsd,
      model: read.model,
      transcript: path.relative(options.repo, transcript),
      ghCalls,
    };
  } finally {
    process.off("SIGINT", interrupted);
    workspace.remove();
  }
};

export async function runCase(evalCase: EvalCase, options: RunOptions): Promise<boolean> {
  const trials = evalCase.trials.filter(
    ({ id }) => options.trial === undefined || id === options.trial,
  );

  const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
  const out = path.join(options.results, evalCase.id, stamp);
  const done: Array<TrialRun> = [];

  mkdirSync(out, { recursive: true });

  for (let run = 1; run <= options.runs; run += 1) {
    for (const trial of trials) {
      console.error(`${evalCase.id} run ${run}/${options.runs}: ${trial.id}`);

      // oxlint-disable-next-line no-await-in-loop -- one session at a time: they share the account's rate limit, and a run's cost stays readable
      const row = await runTrial(evalCase, trial, run, out, options);

      done.push(row);
      appendFileSync(path.join(out, "runs.jsonl"), `${JSON.stringify(row)}\n`);
    }
  }

  const summary = summarize(evalCase, options.runs, done);

  writeFileSync(path.join(out, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`${report(summary)}\n  results: ${path.relative(options.repo, out)}`);

  return summary.pass;
}

export const runsOption = z.coerce.number().int().positive();
