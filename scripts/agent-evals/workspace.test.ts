import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { ensureCommit } from "./workspace";

const git = (cwd: string, args: Array<string>) =>
  Bun.spawnSync(["git", ...args], { cwd, stderr: "pipe" });

describe("ensureCommit", () => {
  test("fetches a pinned commit a shallow clone (CI's checkout) doesn't have", () => {
    const repo = path.resolve(import.meta.dir, "../..");
    const older = git(repo, ["rev-parse", "HEAD~3"]).stdout.toString().trim();
    const clone = path.join(mkdtempSync(path.join(tmpdir(), "agent-evals-shallow-")), "clone");

    git(repo, ["clone", "-q", "--depth", "1", `file://${repo}`, clone]);

    expect(git(clone, ["cat-file", "-e", `${older}^{commit}`]).exitCode).not.toBe(0);

    ensureCommit(clone, older);

    expect(git(clone, ["cat-file", "-e", `${older}^{commit}`]).exitCode).toBe(0);
  });
});
