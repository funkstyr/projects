// Bun's test coverage (lcov) as vitest's json-summary, so a workspace whose tests run
// under `bun test` (apps/server's test-bun/) takes part in scripts/coverage.ts.

import path from "node:path";

export type Count = { total: number; covered: number; skipped: number; pct: number };

export type SummaryEntry = { lines: Count; statements: Count; functions: Count; branches: Count };

// vitest's coverage-summary.json: `total` plus one entry per absolute file path.
export type CoverageSummary = Record<string, SummaryEntry>;

// A merged summary: `total` and each file's entry, as coverage-summary.json lays them out.
export type MergedSummary = { total: SummaryEntry; files: Map<string, SummaryEntry> };

const METRICS = ["lines", "statements", "functions", "branches"] as const;

// istanbul's rounding (two places), and its 100% for nothing to cover.
function count(covered: number, total: number): Count {
  const pct = total === 0 ? 100 : Math.round((covered / total) * 10_000) / 100;

  return { total, covered, skipped: 0, pct };
}

function field(record: ReadonlyArray<string>, key: string): number {
  const line = record.find((l) => l.startsWith(`${key}:`));

  return line === undefined ? 0 : Number(line.slice(key.length + 1));
}

/** The `src/` files of the workspace at `root` in Bun's lcov (paths relative to `root`). */
export function lcovSummary(lcov: string, root: string): CoverageSummary {
  const src = path.join(root, "src") + path.sep;

  const entries = lcov.split("end_of_record").flatMap((chunk): Array<[string, SummaryEntry]> => {
    const record = chunk.split("\n").map((line) => line.trim());
    const sf = record.find((line) => line.startsWith("SF:"));
    const file = sf === undefined ? "" : path.resolve(root, sf.slice(3));

    if (!file.startsWith(src)) {
      return [];
    }

    const lines = count(field(record, "LH"), field(record, "LF"));

    return [
      [
        file,
        {
          lines,
          // Bun reports lines, not statements.
          statements: lines,
          functions: count(field(record, "FNH"), field(record, "FNF")),
          branches: count(field(record, "BRH"), field(record, "BRF")),
        },
      ],
    ];
  });

  return Object.fromEntries(entries);
}

/**
 * Each file's better run of the two (by lines), and `total` summed from the kept
 * entries. A file's runs aren't unioned line by line: the better one is a floor.
 */
export function mergeSummaries(a: CoverageSummary, b: CoverageSummary): MergedSummary {
  const { total: _a, ...filesA } = a;
  const { total: _b, ...filesB } = b;
  const files = new Map(Object.entries(filesA));

  for (const [file, entry] of Object.entries(filesB)) {
    const other = files.get(file);

    if (other === undefined || entry.lines.pct > other.lines.pct) {
      files.set(file, entry);
    }
  }

  const kept = [...files.values()];

  const sum = (metric: (typeof METRICS)[number]): Count =>
    count(
      kept.reduce((n, e) => n + e[metric].covered, 0),
      kept.reduce((n, e) => n + e[metric].total, 0),
    );

  const total: SummaryEntry = {
    lines: sum("lines"),
    statements: sum("statements"),
    functions: sum("functions"),
    branches: sum("branches"),
  };

  return { total, files };
}
