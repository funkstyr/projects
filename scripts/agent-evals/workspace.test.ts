import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { EvalCase } from "./case";
import { ensureCommit, observe, openWorkspace } from "./workspace";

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
  mkdirSync(path.join(origin, "packages/a"), { recursive: true });
  writeFileSync(path.join(origin, "packages/a/package.json"), "{}\n");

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

const caseAt = (pin: string): EvalCase => ({
  id: "X1",
  title: "test",
  pin,
  grading: "checks",
  key: "VERDICT",
  allowed: ["flake"],
  allowedTools: [],
  maxTurns: 1,
  budgetUsd: 1,
  prompt: () => "",
  trials: [],
});

describe("openWorkspace", () => {
  test("works from a shallow clone: own .git, main at the pin, the trial committed on eval/<case>", () => {
    const { first, clone } = shallowClone();
    const evalCase = caseAt(first);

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

  test("links the repo's node_modules and each workspace's, so the checkout's own scripts run", () => {
    const { first, clone } = shallowClone();

    mkdirSync(path.join(clone, "node_modules"));
    mkdirSync(path.join(clone, "packages/a/node_modules/dep"), { recursive: true });

    const workspace = openWorkspace(
      clone,
      caseAt(first),
      { id: "t", message: "start", expected: "flake", edits: [] },
      "/entry.ts",
    );

    try {
      expect(existsSync(path.join(workspace.dir, "node_modules"))).toBe(true);
      expect(existsSync(path.join(workspace.dir, "packages/a/node_modules/dep"))).toBe(true);
      expect(git(workspace.dir, ["status", "--porcelain"])).toBe("");
    } finally {
      workspace.remove();
    }
  });

  test("a trial that starts on main moves main to its edits, so only the agent's work is the diff", () => {
    const { first, clone } = shallowClone();

    const workspace = openWorkspace(
      clone,
      caseAt(first),
      {
        id: "t",
        message: "plant a bug",
        expected: "pr",
        startsOnMain: true,
        edits: [{ path: "notes.md", find: "note 1", replace: "note one" }],
      },
      "/entry.ts",
    );

    try {
      expect(git(workspace.dir, ["rev-parse", "main"])).toBe(
        git(workspace.dir, ["rev-parse", "HEAD"]),
      );
      expect(observe(workspace).changed).toEqual([]);
    } finally {
      workspace.remove();
    }
  });
});

describe("observe", () => {
  test("lists what differs from main, committed or not, with its text; null for a deleted file", () => {
    const { first, clone } = shallowClone();

    const workspace = openWorkspace(
      clone,
      caseAt(first),
      {
        id: "t",
        message: "add",
        expected: "flake",
        edits: [{ path: "committed.md", create: "c\n" }],
      },
      "/entry.ts",
    );

    try {
      writeFileSync(path.join(workspace.dir, "untracked.md"), "u\n");
      git(workspace.dir, ["rm", "-q", "notes.md"]);

      expect(observe(workspace)).toEqual({
        changed: ["committed.md", "notes.md", "untracked.md"],
        files: { "committed.md": "c\n", "notes.md": null, "untracked.md": "u\n" },
      });
    } finally {
      workspace.remove();
    }
  });

  test("still sees work the agent committed on main itself, or moved main past", () => {
    const { first, clone } = shallowClone();

    const workspace = openWorkspace(
      clone,
      caseAt(first),
      { id: "t", message: "start", expected: "flake", edits: [] },
      "/entry.ts",
    );

    try {
      writeFileSync(path.join(workspace.dir, "work.md"), "w\n");
      git(workspace.dir, ["checkout", "-q", "main"]);
      git(workspace.dir, ["add", "-A"]);
      git(workspace.dir, [
        "-c",
        "user.name=t",
        "-c",
        "user.email=t@t",
        "commit",
        "-q",
        "-m",
        "on main",
      ]);

      expect(observe(workspace).changed).toEqual(["work.md"]);
    } finally {
      workspace.remove();
    }
  });
});

describe("repoSkills", () => {
  test("names the checkout's .claude/skills folders as it opens", () => {
    const { first, clone } = shallowClone();

    const workspace = openWorkspace(
      clone,
      caseAt(first),
      {
        id: "t",
        message: "skills",
        expected: "flake",
        edits: [
          { path: ".claude/skills/tdd/SKILL.md", create: "x\n" },
          { path: ".claude/skills/diagnose/SKILL.md", create: "y\n" },
        ],
      },
      "/entry.ts",
    );

    try {
      expect(workspace.repoSkills).toEqual(["diagnose", "tdd"]);
    } finally {
      workspace.remove();
    }
  });
});
