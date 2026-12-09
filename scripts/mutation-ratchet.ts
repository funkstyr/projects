// Pure scoring and comparison for the mutation ratchet; scripts/mutation.ts
// runs Stryker and does the I/O.
//
// Every module in scripts/mutation-modules.ts has its score recorded in
// mutation-baseline.json. A run fails when a module it scored falls below its
// recorded score, so a test that stops asserting something (a deleted
// `expect`) shows up as surviving mutants and a lower score. Scores only climb:
// `bun run mutation:update` records higher ones.
import type { Status } from "./quality-section";

export type MutationModule = {
  // `<package>/<module>`, the baseline's key.
  name: string;
  // The workspace Stryker runs in (its vitest config).
  pkg: string;
  // Files Stryker mutates, relative to `pkg`.
  mutate: ReadonlyArray<string>;
  // Files, relative to `pkg`, whose change makes a PR run this module: the
  // mutated files and the tests written for them.
  watch: ReadonlyArray<string>;
  // Mutate the files where they are rather than in a sandbox copy of the
  // package, for tests that read files outside it by a relative path (Stryker
  // restores each file when it's done).
  inPlace?: boolean;
};

export type Scores = Record<string, number>;

export type MutationRegression = { module: string; baseline: number; current: number };

export type MutationResult = {
  regressions: Array<MutationRegression>;
  // Scored modules the baseline has no entry for.
  unrecorded: Array<string>;
};

// Statuses that count toward the score, as Stryker counts them: a mutant
// a test caught (killed, or hung into a timeout) out of every mutant that
// ran or had no test at all. Compile and runtime errors and ignored mutants
// say nothing about the tests.
const DETECTED = new Set(["Killed", "Timeout"]);
const UNDETECTED = new Set(["Survived", "NoCoverage"]);

/** The mutation score in percent, or null when no mutant counted. */
export function mutationScore(statuses: ReadonlyArray<string>): number | null {
  const detected = statuses.filter((s) => DETECTED.has(s)).length;
  const valid = detected + statuses.filter((s) => UNDETECTED.has(s)).length;

  return valid === 0 ? null : (detected / valid) * 100;
}

/** Floors to two decimals, so the run that wrote a baseline always passes it. */
function floor2(pct: number): number {
  return Math.floor(pct * 100) / 100;
}

export function checkMutationRatchet(baseline: Scores, current: Scores): MutationResult {
  const regressions: Array<MutationRegression> = [];
  const unrecorded: Array<string> = [];

  for (const [module, score] of Object.entries(current)) {
    const recorded = baseline[module];

    if (recorded === undefined) {
      unrecorded.push(module);
    } else if (score < recorded) {
      regressions.push({ module, baseline: recorded, current: score });
    }
  }

  return { regressions, unrecorded };
}

/**
 * The baseline after a run: each scored module's score (floored), the rest
 * kept as recorded, so a run over some modules leaves the others alone.
 */
export function toMutationBaseline(baseline: Scores, current: Scores): Scores {
  const merged = new Map(Object.entries(baseline));

  for (const [module, score] of Object.entries(current)) {
    merged.set(module, floor2(score));
  }

  return Object.fromEntries([...merged].toSorted(([a], [b]) => a.localeCompare(b)));
}

/** The modules a change touches: any changed file (repo-relative) one of them watches. */
export function touchedModules(
  modules: ReadonlyArray<MutationModule>,
  changedFiles: ReadonlyArray<string>,
): Array<MutationModule> {
  return modules.filter((m) =>
    m.watch.some((pattern) => {
      const glob = new Bun.Glob(`${m.pkg}/${pattern}`);

      return changedFiles.some((file) => glob.match(file));
    }),
  );
}

const fmt = (pct: number): string => pct.toFixed(2);

export type MutationSection = { status: Status; detail: string; body: string };

/** The quality report's Mutation section: every scored module against its baseline. */
export function renderMutationSection(baseline: Scores, current: Scores): MutationSection {
  const { regressions, unrecorded } = checkMutationRatchet(baseline, current);
  const modules = Object.keys(current).toSorted((a, b) => a.localeCompare(b));

  const row = (module: string): string => {
    const score = current[module] ?? 0;
    const recorded = baseline[module];

    if (recorded === undefined) {
      return `| ${module} | ${fmt(score)}% | — | new |`;
    }

    const delta = score - recorded;
    const mark = score < recorded ? " ❌" : "";
    const sign = delta >= 0 ? "+" : "";

    return `| ${module} | ${fmt(score)}% | ${fmt(recorded)}% | ${sign}${fmt(delta)}${mark} |`;
  };

  const body =
    modules.length === 0
      ? "### Mutation\n\nNo watched module changed.\n"
      : [
          "### Mutation",
          "",
          "| Module | Score | Baseline | Δ |",
          "| --- | --- | --- | --- |",
          ...modules.map(row),
          "",
          ...(unrecorded.length > 0
            ? [
                `Not in mutation-baseline.json yet: ${unrecorded.join(", ")} (\`bun run mutation:update\`).`,
                "",
              ]
            : []),
        ].join("\n");

  if (regressions.length > 0) {
    return { status: "fail", detail: `${regressions.length} below baseline`, body };
  }

  return {
    status: unrecorded.length > 0 ? "warn" : "pass",
    detail: `${modules.length} module${modules.length === 1 ? "" : "s"}`,
    body,
  };
}
