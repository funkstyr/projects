import { describe, expect, test } from "bun:test";

import { lcovSummary, mergeSummaries } from "./bun-coverage";
import type { CoverageSummary, SummaryEntry } from "./bun-coverage";

const LCOV = [
  "TN:",
  "SF:src/index.ts",
  "FNF:4",
  "FNH:3",
  "DA:1,1",
  "DA:2,0",
  "LF:10",
  "LH:8",
  "end_of_record",
  "TN:",
  "SF:test-bun/free-port.ts",
  "LF:5",
  "LH:5",
  "end_of_record",
  "TN:",
  "SF:../../packages/api/dist/index.js",
  "LF:20",
  "LH:2",
  "end_of_record",
  "",
].join("\n");

const entry = (covered: number, total: number): SummaryEntry => {
  const count = { total, covered, skipped: 0, pct: total === 0 ? 100 : (covered / total) * 100 };

  return { lines: count, statements: count, functions: count, branches: count };
};

describe("lcovSummary", () => {
  test("reads the workspace's src/ files from Bun's lcov, by absolute path", () => {
    expect(lcovSummary(LCOV, "/repo/apps/server")).toEqual({
      "/repo/apps/server/src/index.ts": {
        lines: { total: 10, covered: 8, skipped: 0, pct: 80 },
        statements: { total: 10, covered: 8, skipped: 0, pct: 80 },
        functions: { total: 4, covered: 3, skipped: 0, pct: 75 },
        branches: { total: 0, covered: 0, skipped: 0, pct: 100 },
      },
    });
  });
});

describe("mergeSummaries", () => {
  test("keeps each file's better run and totals the kept entries", () => {
    const vitest: CoverageSummary = {
      total: entry(2, 30),
      "/r/src/index.ts": entry(0, 10),
      "/r/src/migrate.ts": entry(18, 20),
    };

    const bun: CoverageSummary = { "/r/src/index.ts": entry(8, 10) };

    const merged = mergeSummaries(vitest, bun);

    expect(merged.files.get("/r/src/index.ts")).toEqual(entry(8, 10));
    expect(merged.files.get("/r/src/migrate.ts")).toEqual(entry(18, 20));
    expect(merged.total.lines).toEqual({ total: 30, covered: 26, skipped: 0, pct: 86.67 });
  });
});
