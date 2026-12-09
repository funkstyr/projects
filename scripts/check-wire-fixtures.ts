#!/usr/bin/env bun
/**
 * Fails when a room-protocol wire fixture was edited, deleted or renamed since the merge
 * base with `FIXTURES_BASE` (default `origin/main`). The fixtures are frames that decoded
 * once and must always decode (packages/room-protocol/CLAUDE.md): adding one is the only
 * allowed change. Compares the merge base with the working tree, so uncommitted edits
 * fail too.
 *
 *   bun check:wire-fixtures
 */
const FIXTURES = "packages/room-protocol/fixtures/";

export type FixtureViolation = { path: string; change: "edited" | "deleted" | "renamed" };

// By git's status letter; A (added) and C (copied) leave every fixture in place.
const CHANGES = new Map<string, FixtureViolation["change"]>([
  ["M", "edited"],
  ["T", "edited"],
  ["D", "deleted"],
  ["R", "renamed"],
]);

// The fixtures that `git diff --name-status -M` output edits, deletes or renames away.
export function fixtureViolations(nameStatus: string): Array<FixtureViolation> {
  return nameStatus
    .split("\n")
    .filter((line) => line !== "")
    .flatMap((line): Array<FixtureViolation> => {
      const [status = "", path = ""] = line.split("\t");
      const change = CHANGES.get(status.charAt(0));

      return change !== undefined && path.startsWith(FIXTURES) ? [{ path, change }] : [];
    });
}

const main = (): void => {
  const base = process.env["FIXTURES_BASE"] ?? "origin/main";

  const diff = Bun.spawnSync([
    "git",
    "diff",
    "--name-status",
    "-M",
    "--merge-base",
    base,
    "--",
    FIXTURES,
  ]);

  if (diff.exitCode !== 0) {
    console.error(`git diff against ${base} failed: ${diff.stderr.toString().trim()}`);
    process.exit(1);
  }

  const violations = fixtureViolations(diff.stdout.toString());

  if (violations.length > 0) {
    console.error(
      `Wire fixtures are append-only, but these changed since ${base}:\n${violations.map((v) => `  ${v.change}: ${v.path}`).join("\n")}\nRestore them (git checkout ${base} -- <path>). For a changed message, keep the old file and add a new one named for what it adds; make the new field optional so the old frame still decodes.`,
    );
    process.exit(1);
  }

  console.log(`Wire fixtures: none edited or deleted since ${base}.`);
};

if (import.meta.main) {
  main();
}
