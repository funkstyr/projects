/**
 * A trial's checkout: a git worktree outside the repo at the case's pinned
 * commit, on a throwaway branch carrying the trial's edits as one commit,
 * with the repo's node_modules linked in and a `gh` shim folder beside it.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { EvalCase, Trial } from "./case";
import { editedContent } from "./cases";
import type { SessionPaths } from "./session";

export type Workspace = SessionPaths & { dir: string; branch: string; remove: () => void };

const git = (cwd: string, args: Array<string>): string => {
  const run = Bun.spawnSync(["git", ...args], { cwd, stderr: "pipe" });

  if (run.exitCode !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${run.stderr.toString()}`);
  }

  return run.stdout.toString();
};

const applyEdits = (dir: string, trial: Trial): void => {
  for (const edit of trial.edits) {
    const file = path.join(dir, edit.path);
    const next = editedContent(existsSync(file) ? readFileSync(file, "utf8") : undefined, edit);

    if (next instanceof Error) {
      throw next;
    }

    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, next);
  }
};

// The `gh` on the session's PATH: this script in shim mode, under the same bun.
const writeShim = (shimDir: string, entry: string): void => {
  mkdirSync(shimDir, { recursive: true });
  writeFileSync(
    path.join(shimDir, "gh"),
    `#!/bin/sh\nexec "${process.execPath}" "${entry}" --gh-shim "$@"\n`,
    {
      mode: 0o755,
    },
  );
};

export function openWorkspace(
  repo: string,
  evalCase: EvalCase,
  trial: Trial,
  label: string,
  entry: string,
): Workspace {
  const root = mkdtempSync(path.join(tmpdir(), "agent-evals-"));
  const dir = path.join(root, "checkout");
  const branch = `agent-evals/${evalCase.id}/${trial.id}/${label}`;

  git(repo, ["worktree", "add", "-q", "-b", branch, dir, evalCase.pin]);

  const remove = (): void => {
    Bun.spawnSync(["git", "worktree", "remove", "--force", dir], { cwd: repo });
    Bun.spawnSync(["git", "branch", "-D", branch], { cwd: repo, stderr: "ignore" });
    rmSync(root, { recursive: true, force: true });
  };

  try {
    symlinkSync(path.join(repo, "node_modules"), path.join(dir, "node_modules"));
    applyEdits(dir, trial);
    git(dir, ["add", "-A"]);
    git(dir, [
      "-c",
      "user.name=agent-evals",
      "-c",
      "user.email=agent-evals@localhost",
      "commit",
      "-q",
      "--no-verify",
      "-m",
      trial.message,
    ]);

    const paths: SessionPaths = {
      shimDir: path.join(root, "bin"),
      ghConfigDir: path.join(root, "gh-config"),
      ghFixtures: path.join(root, "gh-fixtures.json"),
      ghLog: path.join(root, "gh-calls.jsonl"),
    };

    writeShim(paths.shimDir, entry);
    mkdirSync(paths.ghConfigDir);
    writeFileSync(paths.ghFixtures, JSON.stringify(trial.gh ?? []));
    writeFileSync(paths.ghLog, "");

    return { ...paths, dir, branch, remove };
  } catch (error) {
    remove();

    throw error;
  }
}

// Whether a file differs from the pinned commit, committed or not.
export function changedSincePin(workspace: Workspace, pin: string, file: string): boolean {
  const atPin = Bun.spawnSync(["git", "show", `${pin}:${file}`], {
    cwd: workspace.dir,
  }).stdout.toString();

  const now = path.join(workspace.dir, file);

  return !existsSync(now) || readFileSync(now, "utf8") !== atPin;
}
