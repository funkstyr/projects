#!/usr/bin/env bun
/**
 * Run from a workspace whose `coverage` script runs vitest with coverage, then
 * `bun test --coverage --coverage-reporter=lcov --coverage-dir=coverage/bun`: folds Bun's
 * lcov into vitest's coverage/coverage-summary.json (bun-coverage.ts), so
 * scripts/coverage.ts sees what either runner covered.
 */
import { z } from "zod";

import { lcovSummary, mergeSummaries } from "./bun-coverage";
import type { CoverageSummary } from "./bun-coverage";

const SUMMARY = "coverage/coverage-summary.json";
const LCOV = "coverage/bun/lcov.info";

const count = z.object({
  total: z.number(),
  covered: z.number(),
  skipped: z.number(),
  pct: z.number(),
});

const summarySchema = z.record(
  z.string(),
  z.object({ lines: count, statements: count, functions: count, branches: count }),
);

const vitest: CoverageSummary = summarySchema.parse(await Bun.file(SUMMARY).json());
const bun = lcovSummary(await Bun.file(LCOV).text(), process.cwd());

const { total, files } = mergeSummaries(vitest, bun);

await Bun.write(SUMMARY, `${JSON.stringify({ total, ...Object.fromEntries(files) }, null, 2)}\n`);

console.warn(`Merged ${Object.keys(bun).length} files of Bun coverage into ${SUMMARY}`);
