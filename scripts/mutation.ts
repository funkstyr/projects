#!/usr/bin/env bun
import type { Subprocess } from "bun";
/**
 * Mutation testing (StrykerJS, vitest runner) on the pure cores listed in
 * scripts/mutation-modules.ts, with a ratchet: no module may score below its
 * entry in mutation-baseline.json.
 *
 *   bun run mutation                      # every module; fail on any drop
 *   bun run mutation --changed origin/main  # only modules a branch touched
 *   bun run mutation --only royalty/engine  # named modules (comma-separated)
 *   bun run mutation:update               # every module; record the scores
 *
 * Runs are incremental: each module keeps Stryker's incremental file under
 * `.stryker/incremental/` (CI caches it), so a rerun tests only mutants whose
 * code or tests changed.
 *
 * - `MUTATION_REPORT=<path>` writes the Mutation section of the PR quality
 *   report (written before the exit code is decided).
 * - `MUTATION_SUMMARY=<path>` appends the same markdown there (the nightly
 *   workflow passes `$GITHUB_STEP_SUMMARY`).
 */
import { appendFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";

import { changedFiles } from "./changed-files";
import { MUTATION_MODULES } from "./mutation-modules";
import {
  checkMutationRatchet,
  mutationScore,
  renderMutationSection,
  toMutationBaseline,
  touchedModules,
} from "./mutation-ratchet";
import type { MutationModule, Scores } from "./mutation-ratchet";
import { writeQualityFile } from "./quality-section";
import { sweepSandboxes } from "./stryker-sandbox";
import type { Swept } from "./stryker-sandbox";

const BASELINE_PATH = "mutation-baseline.json";
const WORK_DIR = resolve(".stryker");

const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    changed: { type: "string" },
    only: { type: "string" },
    update: { type: "boolean", default: false },
  },
});

const reportSchema = z.object({
  files: z.record(z.string(), z.object({ mutants: z.array(z.object({ status: z.string() })) })),
});

const baselineSchema = z.record(z.string(), z.number());

function selectModules(): ReadonlyArray<MutationModule> {
  if (values.only !== undefined) {
    const names = new Set(values.only.split(","));
    const unknown = [...names].filter((n) => !MUTATION_MODULES.some((m) => m.name === n));

    if (unknown.length > 0) {
      throw new Error(`Unknown mutation module: ${unknown.join(", ")}`);
    }

    return MUTATION_MODULES.filter((m) => names.has(m.name));
  }

  return values.changed === undefined
    ? MUTATION_MODULES
    : touchedModules(MUTATION_MODULES, changedFiles(values.changed));
}

const slug = (name: string): string => name.replace("/", "--");

// Stryker's config for one module. `tsconfigFile` names a file that doesn't
// exist: Stryker would otherwise rewrite the package's tsconfig through
// TypeScript's JS API, which TypeScript 7 (native) doesn't have, and vitest
// doesn't read it anyway. `related` runs only the tests that import a mutant.
function strykerConfig(m: MutationModule) {
  return {
    testRunner: "vitest",
    plugins: ["@stryker-mutator/vitest-runner"],
    vitest: { configFile: "vitest.config.ts", related: true },
    mutate: m.mutate,
    reporters: ["json", "clear-text", "progress"],
    jsonReporter: { fileName: `${WORK_DIR}/reports/${slug(m.name)}.json` },
    incremental: true,
    incrementalFile: `${WORK_DIR}/incremental/${slug(m.name)}.json`,
    tempDirName: ".stryker-tmp",
    inPlace: m.inPlace ?? false,
    tsconfigFile: "tsconfig.stryker-none.json",
    timeoutMS: 20_000,
    cleanTempDir: "always",
    thresholds: { high: 80, low: 60, break: null },
  };
}

const modules = selectModules();

// The Stryker run in progress, for the signal handlers below.
let running: Subprocess | undefined;

// Set once a signal arrives: no further module starts, and the run ends in the handler.
let stopping: Promise<never> | undefined;

function reportSweep({ removed, kept }: Swept): void {
  for (const pkg of removed) {
    console.warn(`Removed a leftover Stryker sandbox in ${pkg}.`);
  }

  for (const pkg of kept) {
    console.error(
      `${pkg} has a leftover Stryker sandbox from an in-place run: it may hold the backups of ` +
        `mutated sources. Check \`git status\` there and restore them before deleting it.`,
    );
  }
}

// Ctrl-C reaches Stryker too (one process group); a SIGTERM (a cancelled CI job) reaches only
// this script, so it's passed on. Either way Stryker gets to finish disposing (an in-place
// run restores the real sources then) before its sandboxes are swept.
async function interrupted(signal: "SIGINT" | "SIGTERM"): Promise<never> {
  if (running !== undefined) {
    running.kill(signal);
    await running.exited;
  }

  reportSweep(sweepSandboxes(process.cwd(), modules));
  process.exit(signal === "SIGINT" ? 130 : 143);
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    stopping ??= interrupted(signal);
  });
}

async function score(m: MutationModule): Promise<number> {
  const configPath = `${WORK_DIR}/configs/${slug(m.name)}.json`;

  await Bun.write(configPath, JSON.stringify(strykerConfig(m), null, 2));
  console.log(`\n▶ ${m.name} (${m.pkg}: ${m.mutate.join(" ")})`);

  const run = Bun.spawn(["bunx", "stryker", "run", configPath], {
    cwd: m.pkg,
    stdout: "inherit",
    stderr: "inherit",
  });

  running = run;

  const code = await run.exited;

  running = undefined;

  if (code !== 0) {
    throw new Error(`Stryker failed on ${m.name}`);
  }

  const report = reportSchema.parse(
    await Bun.file(`${WORK_DIR}/reports/${slug(m.name)}.json`).json(),
  );

  const statuses = Object.values(report.files).flatMap((f) => f.mutants.map((x) => x.status));
  const pct = mutationScore(statuses);

  if (pct === null) {
    throw new Error(`${m.name}: Stryker made no mutant that counts toward a score`);
  }

  return pct;
}

await mkdir(`${WORK_DIR}/configs`, { recursive: true });

// What a killed run (SIGKILL, a closed laptop) left behind, in this run's packages only: another
// run on other modules may be using its own sandbox. Two runs on one package still collide.
reportSweep(sweepSandboxes(process.cwd(), modules));

const current: Scores = {};

const failed: Array<string> = [];

// One module failing to run (its tests fail unmutated, say) doesn't throw
// away the others' scores.
for (const m of modules) {
  // Ctrl-C makes the running Stryker exit non-zero too; don't start the next module.
  if (stopping !== undefined) {
    break;
  }

  try {
    // oxlint-disable-next-line no-await-in-loop -- one Stryker run at a time: each uses every core
    current[m.name] = await score(m);
  } catch (error) {
    console.error(`\n${m.name}: ${error instanceof Error ? error.message : String(error)}`);
    failed.push(m.name);
  }
}

// An interrupted run ends in its handler (sweep, then exit 130 / 143), not with a score.
if (stopping !== undefined) {
  await stopping;
}

const baselineFile = Bun.file(BASELINE_PATH);

const baseline = (await baselineFile.exists())
  ? baselineSchema.parse(await baselineFile.json())
  : {};

if (values.update) {
  await Bun.write(
    BASELINE_PATH,
    `${JSON.stringify(toMutationBaseline(baseline, current), null, 2)}\n`,
  );
  console.log(`\nWrote ${BASELINE_PATH}. Commit it with the change that moved the scores.`);
  process.exit(failed.length > 0 ? 1 : 0);
}

const section = renderMutationSection(baseline, current);
const reportPath = process.env["MUTATION_REPORT"];

if (reportPath) {
  await writeQualityFile(reportPath, { kind: "section", name: "mutation", ...section });
}

const summaryPath = process.env["MUTATION_SUMMARY"];

if (summaryPath) {
  await appendFile(summaryPath, `${section.body}\n`);
}

console.log(`\n${section.body}`);

const { regressions, unrecorded } = checkMutationRatchet(baseline, current);

for (const r of regressions) {
  console.error(`${r.module}: ${r.current.toFixed(2)}% is below its baseline ${r.baseline}%.`);
}

for (const module of unrecorded) {
  console.error(
    `${module}: not in ${BASELINE_PATH}; run \`bun run mutation:update\` and commit it.`,
  );
}

for (const module of failed) {
  console.error(`${module}: Stryker didn't finish, so it has no score (see its output above).`);
}

if (regressions.length > 0 || unrecorded.length > 0 || failed.length > 0) {
  console.error(
    "\nMutation ratchet failed: tests let more mutants survive. Assert what the code does " +
      "(the surviving mutants are listed above). A drop by intent (deleting code with its " +
      "tests) needs `bun run mutation:update`, justified in the PR.",
  );
  process.exit(1);
}

console.log("Mutation: every module scored at or above its baseline.");
