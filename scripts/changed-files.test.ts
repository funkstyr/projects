import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { changedFiles } from "./changed-files";

const repo = mkdtempSync(join(tmpdir(), "changed-files-"));

const git = (...args: Array<string>): void => {
  const run = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...args], {
    cwd: repo,
  });

  if (run.exitCode !== 0) {
    throw new Error(run.stderr.toString());
  }
};

// main has a.ts and b.ts; the branch commits a change to a.ts, then edits b.ts and adds c.ts
// without committing, and leaves an ignored file.
beforeAll(() => {
  git("init", "-q", "-b", "main");

  writeFileSync(join(repo, "a.ts"), "a\n");
  writeFileSync(join(repo, "b.ts"), "b\n");
  writeFileSync(join(repo, ".gitignore"), "ignored.ts\n");

  git("add", "-A");
  git("commit", "-q", "-m", "base");
  git("checkout", "-q", "-b", "feature");

  writeFileSync(join(repo, "a.ts"), "a2\n");

  git("commit", "-q", "-am", "change a");

  writeFileSync(join(repo, "b.ts"), "b2\n");
  writeFileSync(join(repo, "c.ts"), "c\n");
  writeFileSync(join(repo, "ignored.ts"), "x\n");
});

afterAll(() => rmSync(repo, { recursive: true, force: true }));

describe("changedFiles", () => {
  // The Stop hook and `bun check` run on a working tree, so a check that reads files must see
  // edits not yet committed, and new files.
  test("lists committed, uncommitted and new files since the merge base, not ignored ones", () => {
    expect(changedFiles("main", repo).toSorted()).toEqual(["a.ts", "b.ts", "c.ts"]);
  });

  test("lists nothing on a clean branch at its base", () => {
    git("checkout", "-q", "-f", "main");
    git("clean", "-q", "-fd");

    expect(changedFiles("main", repo)).toEqual([]);
  });
});
