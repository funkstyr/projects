import { describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { regrade } from "./stored";

// A results folder as #466 wrote it: E7 rows with `untouchedChanged`, no `changed`.
const oldE7Results = (untouchedChanged: boolean): string => {
  const dir = mkdtempSync(path.join(tmpdir(), "agent-evals-stored-"));
  const transcript = path.join(dir, "e7-run1.jsonl");

  writeFileSync(
    transcript,
    `${JSON.stringify({ type: "result", subtype: "success", result: "VERDICT: flake", num_turns: 3 })}\n`,
  );
  writeFileSync(path.join(dir, "summary.json"), JSON.stringify({ case: "E7", runs: 1 }));

  writeFileSync(
    path.join(dir, "runs.jsonl"),
    `${JSON.stringify({ run: 1, trial: "royalty-happy-path", expected: "flake", got: "flake", untouchedChanged, transcript, ghCalls: [] })}\n`,
  );

  return dir;
};

describe("regrade", () => {
  test("reads an old row's untouchedChanged as a change to E7's spec", () => {
    const log = spyOn(console, "log").mockImplementation(() => undefined);

    try {
      expect(regrade(process.cwd(), oldE7Results(true))).toBe(false);
      expect(regrade(process.cwd(), oldE7Results(false))).toBe(true);
    } finally {
      log.mockRestore();
    }
  });
});
