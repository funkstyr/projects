import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");
const SCRIPT = path.join(ROOT, "scripts/pre-commit-oxlint.sh");

// A staged file with a lint error --fix can't fix, inside the tree so the repo's config applies.
const dir = path.join(ROOT, "scripts", `.pre-commit-probe-${process.pid}`);
const file = path.join(dir, "probe.ts");

beforeAll(() => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, "export function probe(value: any): number {\n  return value;\n}\n");
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

type HookRun = { code: number; output: string };

function commitHook(agent: boolean): HookRun {
  const env = { ...process.env };

  delete env["CLAUDECODE"];

  const proc = Bun.spawnSync(["bash", SCRIPT, file], {
    cwd: ROOT,
    env: agent ? { ...env, CLAUDECODE: "1" } : env,
  });

  return { code: proc.exitCode, output: proc.stdout.toString() + proc.stderr.toString() };
}

describe("pre-commit oxlint", () => {
  // oxlint-disable-next-line local/no-test-timeout-override -- runs the commit hook's oxlint over a temp checkout
  test("blocks an agent's commit with a lint error", () => {
    const run = commitHook(true);

    expect(run.code).not.toBe(0);
    expect(run.output).toContain("no-explicit-any");
  }, 30_000);

  // oxlint-disable-next-line local/no-test-timeout-override -- runs the commit hook's oxlint over a temp checkout
  test("lets a person's commit through, still showing the error", () => {
    const run = commitHook(false);

    expect(run.code).toBe(0);
    expect(run.output).toContain("no-explicit-any");
  }, 30_000);
});
