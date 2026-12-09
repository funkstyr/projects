#!/usr/bin/env bun
/**
 * Lint warnings in the files this branch changes, as a section of the PR
 * quality report:
 *
 *   LINT_REPORT=<path> bun scripts/lint-report.ts
 *
 * Diffs against `LINT_BASE` (default `origin/main`). Runs oxlint with the
 * repo config; run it after `bun run check-types` (type-aware rules read the
 * packages' emitted types).
 *
 * Warnings don't fail it (errors already fail `bun lint`), with one exception:
 * the size and complexity ratchet (scripts/lint-ratchet.ts). A changed file
 * that newly crosses `max-lines` or `complexity`, or grows while over it,
 * fails it, measured against the same file on the merge base.
 */
import { readFileSync } from "node:fs";
import { z } from "zod";

import { changedFiles, renamedFrom, textOnMergeBase } from "./changed-files";
import { measureSources } from "./lint-measure";
import type { Source } from "./lint-measure";
import { RATCHET_RULES, ratchetViolations, violationItem, warnedMeasures } from "./lint-ratchet";
import { renderLintSection, warningsInFiles } from "./lint-warnings";
import type { LintWarning } from "./lint-warnings";
import { writeQualityFile } from "./quality-section";

const outputSchema = z.object({
  diagnostics: z.array(
    z.object({
      message: z.string(),
      code: z.string().optional(),
      severity: z.string(),
      help: z.string().optional(),
      filename: z.string(),
      labels: z.array(z.object({ span: z.object({ line: z.number() }) })).optional(),
    }),
  ),
});

const lint = Bun.spawnSync(["bunx", "oxlint", "--format=json"]);
const output = outputSchema.parse(JSON.parse(lint.stdout.toString()));

const warnings: Array<LintWarning> = output.diagnostics
  .filter((d) => d.severity === "warning")
  .map((d) => ({
    file: d.filename,
    line: d.labels?.[0]?.span.line ?? 1,
    rule: d.code ?? "oxlint",
    message: d.message,
    help: d.help,
  }));

const base = process.env["LINT_BASE"] ?? "origin/main";
const inChanged = warningsInFiles(warnings, changedFiles(base));

// Only files over a limit at HEAD, so the config's exemptions (max-lines off) still hold.
const overLimit = [
  ...new Set(
    inChanged
      .filter((w) => RATCHET_RULES.some((rule) => w.rule.endsWith(`(${rule})`)))
      .map((w) => w.file),
  ),
];

const renames = renamedFrom(base);

const baseSources: Array<Source> = overLimit.flatMap((file) => {
  const text = textOnMergeBase(base, renames.get(file) ?? file);

  return text === undefined ? [] : [{ file, text }];
});

// Violations come only from HEAD's measures: keeping those HEAD's real lint warned on
// is enough for the config's per-file exemptions to hold.
const violations = ratchetViolations(
  warnedMeasures(
    measureSources(overLimit.map((file) => ({ file, text: readFileSync(file, "utf8") }))),
    inChanged,
  ),
  measureSources(baseSources),
);

console.log(
  `${warnings.length} lint warnings, ${inChanged.length} in changed files, ${violations.length} over the ratchet`,
);

if (process.env["LINT_REPORT"]) {
  await writeQualityFile(process.env["LINT_REPORT"], renderLintSection(inChanged, violations));
}

if (violations.length > 0) {
  console.error("A changed file crossed a size or complexity limit, or grew while over it:");
  console.error(violations.map(violationItem).join("\n"));
  process.exitCode = 1;
}
