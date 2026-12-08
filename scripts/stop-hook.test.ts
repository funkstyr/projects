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

const HOOK = join(import.meta.dir, "../.claude/hooks/stop-fix-and-check.sh");

// A `bun` on PATH that stands in for the gate: `check-types` fails when the tree it runs in has
// a BROKEN file, every other command passes. It logs each command's directory.
const STUB_BUN = `#!/usr/bin/env bash
echo "$PWD $*" >> "$STUB_LOG"
if [ "$1" = "check-types" ] && [ -f BROKEN ]; then
  echo "src/a.ts(1,7): error TS2322: Type 'string' is not assignable to type 'number'."
  exit 1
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

type HookRun = { code: number; stderr: string; ranIn: Array<string> };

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
    },
  });

  const ranIn = [
    ...new Set(
      readFileSync(log, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => line.slice(0, line.indexOf(" "))),
    ),
  ];

  return { code: proc.exitCode, stderr: proc.stderr.toString(), ranIn };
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
});
