const gitIn = (cwd: string | undefined, args: ReadonlyArray<string>): string => {
  const run = Bun.spawnSync(["git", ...args], { cwd, stderr: "pipe" });

  if (run.exitCode !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${run.stderr.toString().trim()}`);
  }

  return run.stdout.toString();
};

const lines = (text: string): Array<string> => text.split("\n").filter((line) => line !== "");

// Files a branch changed since its merge base with `base` (e.g. origin/main): added, copied,
// modified or renamed, as repo-relative paths. The working tree's, not just HEAD's: edits not
// yet committed and new untracked files count, so a check run before a commit (the Stop hook,
// `bun check`) sees them. In CI the working tree is HEAD.
export function changedFiles(base: string, cwd?: string): Array<string> {
  const mergeBase = gitIn(cwd, ["merge-base", base, "HEAD"]).trim();
  const tracked = lines(gitIn(cwd, ["diff", "--name-only", "--diff-filter=ACMR", mergeBase]));
  const added = lines(gitIn(cwd, ["ls-files", "--others", "--exclude-standard"]));

  return [...new Set([...tracked, ...added])];
}

// Where each file the branch renamed since its merge base with `base` came from: new path → old
// path. Like `changedFiles`, the working tree's: a rename staged (`git mv`) but not committed
// counts. A plain `mv` git hasn't been told about reads as a new file until it is added.
export function renamedFrom(base: string, cwd?: string): Map<string, string> {
  const mergeBase = gitIn(cwd, ["merge-base", base, "HEAD"]).trim();
  const diff = gitIn(cwd, ["diff", "--name-status", "-M", "--diff-filter=R", mergeBase]);

  return new Map(
    lines(diff).flatMap((line) => {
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
