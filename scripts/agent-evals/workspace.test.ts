import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { EvalCase } from "./case";
import { ensureCommit, openWorkspace } from "./workspace";

const git = (cwd: string, args: Array<string>): string => {
  const run = Bun.spawnSync(["git", ...args], { cwd, stderr: "pipe" });

  if (run.exitCode !== 0) {
    throw new Error(`git ${args.join(" ")}: ${run.stderr.toString()}`);
  }

  return run.stdout.toString().trim();
};

const has = (cwd: string, sha: string): boolean =>
  Bun.spawnSync(["git", "cat-file", "-e", `${sha}^{commit}`], { cwd }).exitCode === 0;

// A three-commit repo and a one-commit-deep clone of it: CI's checkout of this repo, in small.
const shallowClone = () => {
  const scratch = mkdtempSync(path.join(tmpdir(), "agent-evals-shallow-"));
  const origin = path.join(scratch, "origin");
  const clone = path.join(scratch, "clone");
  const commits: Array<string> = [];

  git(scratch, ["init", "-q", "-b", "main", origin]);

  for (const n of [1, 2, 3]) {
    writeFileSync(path.join(origin, "notes.md"), `note ${n}\n`);
    git(origin, ["add", "-A"]);
    git(origin, ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", `note ${n}`]);
    commits.push(git(origin, ["rev-parse", "HEAD"]));
  }

  git(scratch, ["clone", "-q", "--depth", "1", `file://${origin}`, clone]);

  return { first: commits[0] ?? "", clone };
};

describe("ensureCommit", () => {
  test("fetches a pinned commit a shallow clone doesn't have", () => {
    const { first, clone } = shallowClone();

    expect(has(clone, first)).toBe(false);

    ensureCommit(clone, first);

    expect(has(clone, first)).toBe(true);
  });
});

describe("openWorkspace", () => {
  test("works from a shallow clone: own .git, main at the pin, the trial committed on eval/<case>", () => {
    const { first, clone } = shallowClone();

    const evalCase: EvalCase = {
      id: "X1",
      title: "test",
      pin: first,
      grading: "flake",
      key: "VERDICT",
      allowed: ["flake"],
      allowedTools: [],
      maxTurns: 1,
      prompt: () => "",
      trials: [],
    };

    const workspace = openWorkspace(
      clone,
      evalCase,
      {
        id: "t",
        message: "add a file",
        expected: "flake",
        edits: [{ path: "added.md", create: "added\n" }],
      },
      "/entry.ts",
    );

    try {
      expect(git(workspace.dir, ["branch", "--show-current"])).toBe("eval/X1");
      expect(git(workspace.dir, ["rev-parse", "main"])).toBe(first);
      expect(git(workspace.dir, ["diff", "--name-only", "main...HEAD"])).toBe("added.md");
      expect(readFileSync(path.join(workspace.dir, "notes.md"), "utf8")).toBe("note 1\n");
      expect(git(clone, ["branch", "--list", "eval/*"])).toBe("");
    } finally {
      workspace.remove();
    }
  });
});
