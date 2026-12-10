#!/usr/bin/env bun
/**
 * One e2e group's results for the PR quality report, from Playwright's JSON
 * report:
 *
 *   E2E_RESULTS=apps/e2e/playwright-results.json E2E_GROUP=rooms E2E_REPORT=<path> bun scripts/e2e-report.ts
 *
 * Writes JSON; `bun scripts/quality-report.ts` merges the groups into one
 * section. With FLAKY_LEDGER=<path> it also writes the group's flaky-spec
 * ledger (scripts/flaky-ledger.ts), stamped with the CI run (GITHUB_SHA,
 * GITHUB_RUN_ID) and the time now. Writes nothing when the results file is missing (the job failed
 * before any test ran; its log says why). Never fails: the e2e step already
 * did.
 */
import { readResults, reportSchema } from "./e2e-results";
import { flakyLedger } from "./flaky-ledger";
import { writeQualityFile } from "./quality-section";

const resultsPath = process.env["E2E_RESULTS"] ?? "apps/e2e/playwright-results.json";
const file = Bun.file(resultsPath);

if (await file.exists()) {
  const results = readResults(reportSchema.parse(await file.json()));
  const group = process.env["E2E_GROUP"] ?? "all";

  console.log(
    `e2e (${group}): ${results.failed.length} failed, ${results.flaky.length} flaky, ${results.passed} passed`,
  );

  if (process.env["E2E_REPORT"]) {
    await writeQualityFile(process.env["E2E_REPORT"], { kind: "e2e", group, ...results });
  }

  const ledgerPath = process.env["FLAKY_LEDGER"];

  if (ledgerPath !== undefined && ledgerPath !== "") {
    const run = {
      sha: process.env["GITHUB_SHA"] ?? "",
      runId: Number(process.env["GITHUB_RUN_ID"] ?? 0),
      date: new Date().toISOString(),
      group,
    };

    await Bun.write(ledgerPath, `${JSON.stringify(flakyLedger(run, results), null, 2)}\n`);
  }
} else {
  console.log(`No e2e results at ${resultsPath}; nothing to report.`);
}
