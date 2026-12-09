/**
 * A trial's checkout: a shared clone of the repo in a temp folder, at the
 * case's pinned commit (`main` there), on `eval/<case>` carrying the trial's
 * edits as one commit, with the repo's node_modules linked in and a `gh` shim
 * folder beside it. Removing it is deleting the folder.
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

// A case's pinned commit, fetched when the clone lacks it: CI checks out one commit deep.
export function ensureCommit(repo: string, sha: string): void {
  if (Bun.spawnSync(["git", "cat-file", "-e", `${sha}^{commit}`], { cwd: repo }).exitCode !== 0) {
    git(repo, ["fetch", "-q", "--no-tags", "--depth", "1", "origin", sha]);
  }
}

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
  entry: string,
): Workspace {
  const root = mkdtempSync(path.join(tmpdir(), "agent-evals-"));
  const dir = path.join(root, "checkout");
  const branch = `eval/${evalCase.id}`;
  const remove = (): void => rmSync(root, { recursive: true, force: true });

  ensureCommit(repo, evalCase.pin);

  try {
    // Its own .git (objects borrowed from this repo's), so nothing the agent does with git
    // reaches this repo; no remote, so nothing reaches GitHub; `main` is the pin.
    git(root, ["clone", "-q", "--shared", "--no-checkout", repo, dir]);
    git(dir, ["remote", "remove", "origin"]);
    git(dir, ["branch", "-q", "-f", "main", evalCase.pin]);
    git(dir, ["checkout", "-q", "-b", branch, evalCase.pin]);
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
