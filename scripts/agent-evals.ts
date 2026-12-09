#!/usr/bin/env bun
/**
 * Agent evals: run a case's trials as headless Claude sessions and grade them.
 *
 *   bun run agent-evals --case E3 [--runs 5] [--trial <id>] [--max-turns N] [--budget-usd N]
 *   bun run agent-evals --case all --runs 1      # every case, one after another
 *   bun run agent-evals --compare <results-dir> <results-dir>
 *   bun run agent-evals --regrade <results-dir>   # judge it again from what it recorded
 *
 * Each trial gets its own throwaway checkout at the case's pinned commit, a `gh` shim
 * (canned answers, every call logged, writes recorded and not done) and a
 * scrubbed environment with no GitHub token. Results go to
 * `.agent-evals/results/<case>/<stamp>/` (gitignored). It spends money: it
 * is never part of `bun check`, and its workflow runs only when asked.
 * `--claude <bin>` swaps the CLI (tests).
 */
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";

import { CASES } from "./agent-evals/cases";
import { answerGh } from "./agent-evals/gh-shim";
import { compare } from "./agent-evals/results";
import { runCase, runsOption } from "./agent-evals/run-case";
import { readScored, regrade } from "./agent-evals/stored";

const REPO = path.resolve(import.meta.dir, "..");

const ghFixture = z.object({
  command: z.array(z.string()),
  contains: z.array(z.string()).optional(),
  stdout: z.string(),
  code: z.number().optional(),
});

// The --body-file of a recorded `pr create`, read while the session's file still exists.
const withBodyFile = (
  args: ReadonlyArray<string>,
  body: string | undefined,
): string | undefined => {
  const file =
    args.find((_, index) => args[index - 1] === "--body-file" || args[index - 1] === "-F") ??
    args.find((arg) => arg.startsWith("--body-file="))?.slice("--body-file=".length);

  if (body !== undefined || file === undefined || args[0] !== "pr") {
    return body;
  }

  try {
    return readFileSync(file === "-" ? 0 : file, "utf8");
  } catch {
    return undefined;
  }
};

// `gh` inside a session: answer from the fixtures, log the call.
const ghShim = (args: Array<string>): number => {
  const fixtures = z
    .array(ghFixture)
    .parse(JSON.parse(readFileSync(process.env["AGENT_EVALS_GH_FIXTURES"] ?? "", "utf8")));

  const answer = answerGh(args, fixtures);
  const body = answer.call.kind === "write" ? withBodyFile(args, answer.call.body) : undefined;
  const call = body === undefined ? answer.call : { ...answer.call, body };

  appendFileSync(process.env["AGENT_EVALS_GH_LOG"] ?? "", `${JSON.stringify(call)}\n`);
  process.stdout.write(answer.stdout);
  process.stderr.write(answer.stderr);

  return answer.code;
};

const optionalNumber = (value: string | undefined): number | undefined =>
  value === undefined ? undefined : z.coerce.number().positive().parse(value);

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
      "budget-usd": { type: "string" },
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
    return regrade(REPO, path.resolve(values.regrade)) ? 0 : 1;
  }

  const known = CASES.map(({ id, title }) => `${id} (${title})`).join(", ");
  const cases = values.case === "all" ? CASES : CASES.filter(({ id }) => id === values.case);

  if (cases.length === 0) {
    throw new Error(`--case takes one of ${known}, or all`);
  }

  const options = {
    runs: runsOption.parse(values.runs),
    trial: values.trial,
    maxTurns: optionalNumber(values["max-turns"]),
    budgetUsd: optionalNumber(values["budget-usd"]),
    claude: values.claude,
    results: path.resolve(values.results),
    repo: REPO,
    entry: import.meta.path,
  };

  const passed: Array<boolean> = [];

  for (const evalCase of cases) {
    // oxlint-disable-next-line no-await-in-loop -- cases run one at a time, like their sessions
    passed.push(await runCase(evalCase, options));
  }

  return passed.every(Boolean) ? 0 : 1;
};

if (import.meta.main) {
  process.exit(await main(process.argv.slice(2)));
}
