// The flaky-spec ledger: one small JSON per e2e group per CI run on `main`,
// listing the specs that failed and then passed on a retry. The run stays
// green then, so this is the only record of them. `bun scripts/e2e-report.ts`
// writes it (FLAKY_LEDGER); CI uploads it as `flaky-ledger-<group>`, and the
// Flaky triage workflow (scripts/flaky-triage-run.ts) reads a week of them.
import { z } from "zod";

import type { E2eResults } from "./e2e-results";

// Line numbers drift between commits, so a spec is known by project, file
// and title.
const flakySpecSchema = z.object({ project: z.string(), file: z.string(), title: z.string() });

export type FlakySpec = z.infer<typeof flakySpecSchema>;

export const ledgerSchema = z.object({
  version: z.literal(1),
  sha: z.string(),
  runId: z.number(),
  /**
   * When the run's report step wrote this, ISO 8601: near the end of the e2e
   * job, not the run's start. A run on a commit from before a fix can finish
   * after the fix's issue closed and count as flaking since.
   */
  date: z.string(),
  group: z.string(),
  flaky: z.array(flakySpecSchema),
});

export type FlakyLedger = z.infer<typeof ledgerSchema>;

export type LedgerRun = Pick<FlakyLedger, "sha" | "runId" | "date" | "group">;

export function flakyLedger(run: LedgerRun, results: E2eResults): FlakyLedger {
  return {
    version: 1,
    ...run,
    flaky: results.flaky.map(({ project, file, title }) => ({ project, file, title })),
  };
}
