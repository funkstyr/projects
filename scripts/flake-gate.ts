#!/usr/bin/env bun
/**
 * The flake gate: repeats the e2e specs and unit-test files a branch changed,
 * with retries off, and fails if any run fails once. A spec that passes only
 * on a retry reaches `main` green; this shows it before merge.
 *
 *   bun scripts/flake-gate.ts                  # what the branch changed since origin/main
 *   bun scripts/flake-gate.ts --base <ref>     # ... since another base
 *   bun scripts/flake-gate.ts <file>...        # these files instead (repo-relative)
 *
 * FLAKE_REPEAT (default 5): runs of each. Unit-test files run that many times
 * in parallel, contending for the CPU. E2E specs run with --repeat-each, every
 * page's CPU throttled E2E_CPU_THROTTLE times (default 6) through
 * apps/e2e/cpu-throttle, starting only the stacks their projects use.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { changedFiles } from "./changed-files";
import { e2eSpecs, listedProjects, parseList, parseWorkspace, unitRuns } from "./flake-targets";
import type { UnitRun, Workspace } from "./flake-targets";

const ROOT = join(import.meta.dir, "..");
const REPEAT = Number(process.env["FLAKE_REPEAT"] ?? 5);

function workspaces(): Array<Workspace> {
  return [...new Bun.Glob("{apps,packages}/*/package.json").scanSync({ cwd: ROOT })].map((path) =>
    parseWorkspace(path.slice(0, -"/package.json".length), readFileSync(join(ROOT, path), "utf8")),
  );
}

async function run(command: Array<string>, cwd: string, env: Record<string, string> = {}) {
  const proc = Bun.spawn(command, {
    cwd: join(ROOT, cwd),
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "pipe",
  });

  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  return { code, output: `${out}${err}` };
}

// Each unit run FLAKE_REPEAT times at once; prints the output of every failure.
async function repeatUnit(runs: ReadonlyArray<UnitRun>): Promise<boolean> {
  const results = await Promise.all(
    runs.flatMap((unit) =>
      Array.from({ length: REPEAT }, async (_, index) => ({
        unit,
        index,
        ...(await run(unit.command, unit.cwd)),
      })),
    ),
  );

  const failed = results.filter((result) => result.code !== 0);

  for (const { unit, index, output } of failed) {
    console.error(`\n=== ${unit.cwd}: ${unit.command.join(" ")} failed (run ${index + 1}) ===`);
    console.error(output.trimEnd().split("\n").slice(-80).join("\n"));
  }

  for (const unit of runs) {
    const fails = failed.filter((result) => result.unit === unit).length;

    console.log(
      `${fails === 0 ? "✓" : "✗"} ${unit.cwd}: ${unit.command.join(" ")} — ${REPEAT - fails}/${REPEAT} passed`,
    );
  }

  return failed.length === 0;
}

async function repeatE2e(specs: ReadonlyArray<string>): Promise<boolean> {
  // Which projects run these specs, from Playwright itself: --list starts no server.
  const list = await run(
    ["bunx", "playwright", "test", "--list", "--reporter=json", "--pass-with-no-tests", ...specs],
    "apps/e2e",
    { E2E_PROJECTS: "" },
  );

  if (list.code !== 0) {
    console.error(list.output);

    return false;
  }

  const projects = listedProjects(parseList(list.output.slice(list.output.indexOf("{"))));

  if (projects.length === 0) {
    console.log(`No Playwright project runs ${specs.join(", ")}: skipped.`);

    return true;
  }

  console.log(`e2e: ${specs.join(" ")} in ${projects.join(", ")}, each ${REPEAT} times`);

  const proc = Bun.spawn(
    [
      "bunx",
      "turbo",
      "run",
      "test:e2e",
      "--filter=e2e",
      "--output-logs=new-only",
      "--",
      `--repeat-each=${REPEAT}`,
      "--retries=0",
      "--tsconfig=cpu-throttle/tsconfig.json",
      ...specs,
    ],
    {
      cwd: ROOT,
      env: { ...process.env, E2E_PROJECTS: projects.join(","), E2E_WORKERS: "3" },
      stdio: ["inherit", "inherit", "inherit"],
    },
  );

  return (await proc.exited) === 0;
}

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  options: { base: { type: "string", default: "origin/main" } },
  allowPositionals: true,
});

const changed = positionals.length > 0 ? positionals : changedFiles(values.base);
const units = unitRuns(changed, workspaces());
const specs = e2eSpecs(changed);

if (units.length === 0 && specs.length === 0) {
  console.log("No changed e2e spec or unit-test file: nothing to repeat.");
  process.exit(0);
}

console.log(`Repeating each ${REPEAT} times, retries off.`);

const unitOk = units.length === 0 || (await repeatUnit(units));
const e2eOk = specs.length === 0 || (await repeatE2e(specs));

process.exit(unitOk && e2eOk ? 0 : 1);
