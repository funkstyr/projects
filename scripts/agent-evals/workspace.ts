/**
 * A trial's checkout: a repo of its own in a temp folder, borrowing this
 * repo's objects, at the case's pinned commit (`main` there), on
 * `eval/<case>` carrying the trial's edits as one commit, with the repo's node_modules linked in and a `gh` shim
 * folder beside it. Removing it is deleting the folder.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { EvalCase, Trial } from "./case";
import { editedContent } from "./cases";
import type { SessionPaths } from "./session";

export type Workspace = SessionPaths & {
  dir: string;
  branch: string;
  // What the agent starts from, recorded before it runs: `main` is a ref it can move.
  base: string;
  // The repo's own skills (`.claude/skills/<name>`) at the start.
  repoSkills: Array<string>;
  remove: () => void;
};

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

// `dir` becomes an empty repo that reads this repo's objects, and knows where its history stops.
const borrowObjects = (repo: string, dir: string): void => {
  const common = path.resolve(repo, git(repo, ["rev-parse", "--git-common-dir"]).trim());
  const shallow = path.join(common, "shallow");

  git(path.dirname(dir), ["init", "-q", dir]);
  writeFileSync(
    path.join(dir, ".git/objects/info/alternates"),
    `${path.join(common, "objects")}\n`,
  );
  // The linked node_modules stays out of the trial's commit whatever the pinned .gitignore says.
  writeFileSync(path.join(dir, ".git/info/exclude"), "node_modules\n");

  if (existsSync(shallow)) {
    writeFileSync(path.join(dir, ".git/shallow"), readFileSync(shallow));
  }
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

// The repo's installed packages, root and per workspace (bun links each workspace's own
// dependencies into its folder), so a session's `bun run test` works in any package.
const linkNodeModules = (repo: string, dir: string): void => {
  const found = Array.from(
    new Bun.Glob("{apps,packages,tools}/*/node_modules").scanSync({ cwd: repo, onlyFiles: false }),
  );

  const folders = ["", ...found.map((modules) => path.dirname(modules))];

  for (const folder of folders) {
    if (existsSync(path.join(repo, folder, "node_modules")) && existsSync(path.join(dir, folder))) {
      symlinkSync(path.join(repo, folder, "node_modules"), path.join(dir, folder, "node_modules"));
    }
  }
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
    // Its own .git, borrowing this repo's objects (alternates) and shallow boundary, so the
    // agent's git can't touch this repo's refs, stash or config; no remote, so nothing
    // reaches GitHub; `main` is the pin. (Not `git clone`: it refuses a shallow source, and
    // CI's checkout is one commit deep.)
    borrowObjects(repo, dir);
    git(dir, ["update-ref", "refs/heads/main", evalCase.pin]);
    git(dir, ["checkout", "-q", "-b", branch, evalCase.pin]);
    linkNodeModules(repo, dir);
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
      // A trial with no edits (an issue to work from the pin) still gets its branch.
      "--allow-empty",
      "-m",
      trial.message,
    ]);

    if (trial.startsOnMain === true) {
      git(dir, ["update-ref", "refs/heads/main", "HEAD"]);
    }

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

    const base = git(dir, ["rev-parse", "main"]).trim();
    const skills = path.join(dir, ".claude/skills");

    const repoSkills = existsSync(skills)
      ? readdirSync(skills)
          .filter((name) => existsSync(path.join(skills, name, "SKILL.md")))
          .toSorted()
      : [];

    return { ...paths, dir, branch, base, repoSkills, remove };
  } catch (error) {
    remove();

    throw error;
  }
}

// The cap on a changed file's text kept for judging; larger files are judged by name only.
const MAX_KEPT_BYTES = 200_000;

// What the session left: files differing from its start (committed, staged, unstaged or new), and
// their text now (null when deleted).
type Observed = { changed: Array<string>; files: Record<string, string | null> };

export function observe(workspace: Workspace): Observed {
  const listed = [
    ...git(workspace.dir, ["diff", "--name-only", workspace.base]).split("\n"),
    ...git(workspace.dir, ["ls-files", "--others", "--exclude-standard"]).split("\n"),
  ];

  const changed = [...new Set(listed.filter((file) => file !== ""))].toSorted();

  const files = Object.fromEntries(
    changed.map((file): [string, string | null] => {
      const now = path.join(workspace.dir, file);

      if (!existsSync(now)) {
        return [file, null];
      }

      const text = readFileSync(now, "utf8");

      return [file, text.length > MAX_KEPT_BYTES ? "" : text];
    }),
  );

  return { changed, files } satisfies Observed;
}
