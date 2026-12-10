import { afterEach, describe, expect, test } from "bun:test";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";

import { stepsFor } from "./gate-manifest";

const HOOK = join(import.meta.dir, "../.claude/hooks/stop-fix-and-check.sh");

// A \`bun\` on PATH that stands in for the gate's steps: \`check-types\` fails when the tree it runs
// in has a BROKEN file, \`check:claude-md\` when it has a STALE_LISTING file, and \`fix\` reformats
// ugly.ts when there is one. Every other command passes. It logs each command's directory. The
// gate runner itself (scripts/gate.ts) runs on the real bun, and calls this one for each step.
const STUB_BUN = `#!/usr/bin/env bash
echo "$PWD $*" >> "$STUB_LOG"
case "$1" in */scripts/gate.ts | scripts/gate.ts) exec "$REAL_BUN" "$@" ;; esac
if [ "$1" = "check-types" ] && [ -f BROKEN ]; then
  echo "src/a.ts(1,7): error TS2322: Type 'string' is not assignable to type 'number'."
  exit 1
fi
if [ "$1" = "check:claude-md" ] && [ -f STALE_LISTING ]; then
  echo "packages/x/LAYOUT.md: lists src/gone.ts, which does not exist"
  exit 1
fi
if [ "$1" = "fix" ] && [ -f ugly.ts ]; then
  echo "export const ugly = 1;" > ugly.ts
fi
exit 0
`;

const dirs: Array<string> = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "stop-hook-"));

  dirs.push(dir);

  return dir;
}

function repo(files: Record<string, string> = {}): string {
  const dir = tempDir();

  for (const [name, text] of Object.entries(files)) {
    writeFileSync(join(dir, name), text);
  }

  const git = (...args: Array<string>) =>
    Bun.spawnSync(["git", "-C", dir, ...args], { stdout: "ignore", stderr: "ignore" });

  git("init", "-q");
  git("add", "-A");
  git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init");

  return dir;
}

type HookRun = {
  code: number;
  stdout: string;
  stderr: string;
  ranIn: Array<string>;
  /** Each \`bun\` command the hook ran, without its directory. */
  ran: Array<string>;
};

function runHook(projectDir: string, input: string): HookRun {
  const bin = tempDir();
  const log = join(tempDir(), "bun.log");

  writeFileSync(join(bin, "bun"), STUB_BUN);
  chmodSync(join(bin, "bun"), 0o755);
  writeFileSync(log, "");

  const proc = Bun.spawnSync(["bash", HOOK], {
    stdin: new TextEncoder().encode(input),
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH ?? ""}`,
      CLAUDE_PROJECT_DIR: projectDir,
      STUB_LOG: log,
      REAL_BUN: process.execPath,
    },
  });

  const lines = readFileSync(log, "utf8").split("\n").filter(Boolean);
  const ranIn = [...new Set(lines.map((line) => line.slice(0, line.indexOf(" "))))];
  const ran = lines.map((line) => line.slice(line.indexOf(" ") + 1));

  return {
    code: proc.exitCode,
    stdout: proc.stdout.toString(),
    stderr: proc.stderr.toString(),
    ranIn,
    ran,
  };
}

describe("Stop hook", () => {
  test("gates the tree named by the hook input's cwd, not the project dir", () => {
    const project = repo();
    const worktree = repo({ "a.ts": "export const a = 1;\n" });

    mkdirSync(join(worktree, "src"));
    writeFileSync(join(worktree, "BROKEN"), "");

    const run = runHook(project, JSON.stringify({ cwd: join(worktree, "src") }));

    expect(run.code).toBe(2);
    expect(run.stderr).toContain("error TS2322");
  });

  test("passes a clean tree, running the gate at its top level", () => {
    const project = repo({ BROKEN: "" });
    const worktree = repo();

    mkdirSync(join(worktree, "src"));

    const run = runHook(project, JSON.stringify({ cwd: join(worktree, "src") }));

    expect(run.code).toBe(0);
    expect(run.ranIn).toEqual([realpathSync(worktree)]);
  });

  test("falls back to the project dir when the input names no cwd", () => {
    const project = repo({ BROKEN: "" });

    const run = runHook(project, "{}");

    expect(run.code).toBe(2);
    expect(run.ranIn).toEqual([realpathSync(project)]);
  });

  test("skips a tree unchanged since its last green run", () => {
    const worktree = repo();
    const input = JSON.stringify({ cwd: worktree });

    expect(runHook(repo(), input).code).toBe(0);

    const again = runHook(repo(), input);

    expect(again.code).toBe(0);
    expect(again.ranIn).toEqual([]);
  });

  test("lists the files bun fix changed", () => {
    const worktree = repo({
      "ugly.ts": "export   const ugly=1\n",
      "tidy.ts": "export const t = 1;\n",
    });

    const run = runHook(repo(), JSON.stringify({ cwd: worktree }));

    // A green Stop hook reaches the user only through JSON `systemMessage`.
    const { systemMessage } = z.object({ systemMessage: z.string() }).parse(JSON.parse(run.stdout));

    expect(run.code).toBe(0);
    expect(systemMessage).toContain("ugly.ts");
    expect(systemMessage).not.toContain("tidy.ts");
  });

  test("says nothing about fix when it changed nothing", () => {
    const run = runHook(
      repo(),
      JSON.stringify({ cwd: repo({ "tidy.ts": "export const t = 1;\n" }) }),
    );

    expect(run.code).toBe(0);
    expect(run.stdout).toBe("");
  });

  test("runs bun fix, then each step the gate manifest gives the hook", () => {
    const run = runHook(repo(), JSON.stringify({ cwd: repo() }));

    const steps = run.ran.filter((command) => command !== "fix" && !command.includes("gate.ts"));

    expect(run.code).toBe(0);
    expect(run.ran[0]).toBe("fix");
    expect(steps).toEqual(stepsFor("hook").map((step) => step.command.join(" ")));
  });

  test("fails on a stale LAYOUT.md listing", () => {
    const run = runHook(repo(), JSON.stringify({ cwd: repo({ STALE_LISTING: "" }) }));

    expect(run.code).toBe(2);
    expect(run.stderr).toContain("check:claude-md");
    expect(run.stderr).toContain("src/gone.ts");
  });
});
