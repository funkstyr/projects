#!/usr/bin/env bun
/**
 * Runs the quality gate's steps from scripts/gate-manifest.ts, in the
 * current directory:
 *
 *   bun scripts/gate.ts check   # `bun check`: each step in order, its output
 *                               # as it runs; stops at the first failure
 *   bun scripts/gate.ts hook    # the Stop hook's steps: all of them, quietly;
 *                               # prints each failure's tail and exits 1
 *
 * It imports nothing from node_modules, so the Stop hook still reports in a
 * tree whose `bun install` hasn't run or failed.
 */
import { hookReport, stepsFor } from "./gate-manifest";
import type { StepResult } from "./gate-manifest";

async function check(): Promise<number> {
  for (const step of stepsFor("check")) {
    const proc = Bun.spawn(["bun", ...step.command], { stdio: ["inherit", "inherit", "inherit"] });
    // eslint-disable-next-line no-await-in-loop -- `bun check` runs its steps one after another and stops at the first failure
    const code = await proc.exited;

    if (code !== 0) {
      return code;
    }
  }

  return 0;
}

async function hook(): Promise<number> {
  const results: Array<StepResult> = [];

  for (const step of stepsFor("hook")) {
    const proc = Bun.spawn(["bun", ...step.command], { stdout: "pipe", stderr: "pipe" });

    // eslint-disable-next-line no-await-in-loop -- one step at a time: they share turbo's cache and the CPU
    const [out, err, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);

    results.push({ step, ok: code === 0, output: `${out}${err}` });
  }

  const report = hookReport(results);

  process.stdout.write(report);

  return report === "" ? 0 : 1;
}

const mode = process.argv[2];

if (mode === "check") {
  process.exit(await check());
} else if (mode === "hook") {
  process.exit(await hook());
} else {
  console.error("Usage: bun scripts/gate.ts check|hook");
  process.exit(2);
}
