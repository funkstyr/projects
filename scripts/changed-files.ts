// Files a branch changed since its merge base with `base` (e.g. origin/main):
// added, copied, modified or renamed, as repo-relative paths.
export function changedFiles(base: string): Array<string> {
  const diff = Bun.spawnSync([
    "git",
    "diff",
    "--name-only",
    "--diff-filter=ACMR",
    `${base}...HEAD`,
  ]);

  if (diff.exitCode !== 0) {
    throw new Error(`git diff against ${base} failed: ${diff.stderr.toString().trim()}`);
  }

  return diff.stdout
    .toString()
    .split("\n")
    .filter((line) => line !== "");
}

// Where each file the branch renamed since its merge base with `base` came from: new path → old path.
export function renamedFrom(base: string): Map<string, string> {
  const diff = Bun.spawnSync([
    "git",
    "diff",
    "--name-status",
    "-M",
    "--diff-filter=R",
    `${base}...HEAD`,
  ]);

  return new Map(
    diff.stdout
      .toString()
      .split("\n")
      .flatMap((line) => {
        const [, from, to] = line.split("\t");

        return from && to ? [[to, from] as const] : [];
      }),
  );
}

// `path`'s text on the merge base of `base` and HEAD, or undefined if it didn't exist there.
export function textOnMergeBase(base: string, path: string): string | undefined {
  const mergeBase = Bun.spawnSync(["git", "merge-base", base, "HEAD"]).stdout.toString().trim();
  const show = Bun.spawnSync(["git", "show", `${mergeBase}:${path}`]);

  return show.exitCode === 0 ? show.stdout.toString() : undefined;
}
