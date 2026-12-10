import { describe, expect, test } from "bun:test";

import type { E2eResults } from "./e2e-results";
import { flakyLedger, ledgerSchema } from "./flaky-ledger";

const results: E2eResults = {
  passed: 40,
  failed: [
    {
      project: "rooms",
      title: "rooms/royalty.spec.ts › a fifth guest queues",
      file: "rooms/royalty.spec.ts",
      line: 40,
      error: "Error: timed out",
    },
  ],
  flaky: [
    {
      project: "phone",
      title: "royalty.spec.ts › the Table fits a phone",
      file: "royalty.spec.ts",
      line: 12,
      error: "Error: expect(locator).toBeVisible() failed",
    },
  ],
};

const run = { sha: "abc123", runId: 987, date: "2026-12-09T10:00:00.000Z", group: "pages" };

describe("flakyLedger", () => {
  test("records the run and each spec that passed only on a retry, without line or error", () => {
    expect(flakyLedger(run, results)).toEqual({
      version: 1,
      sha: "abc123",
      runId: 987,
      date: "2026-12-09T10:00:00.000Z",
      group: "pages",
      flaky: [
        {
          project: "phone",
          file: "royalty.spec.ts",
          title: "royalty.spec.ts › the Table fits a phone",
        },
      ],
    });
  });

  test("reads back through its schema, as the triage job parses it", () => {
    const ledger = flakyLedger(run, results);
    const written = JSON.stringify(ledger);

    expect(ledgerSchema.parse(JSON.parse(written))).toEqual(ledger);
  });
});
