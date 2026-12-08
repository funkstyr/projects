import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";

import { riskGate } from "./risk-gate";

const high = { tier: "high" as const, reason: "gate config: turbo.json" };
const medium = { tier: "medium" as const, reason: "40 non-test lines" };

describe("riskGate", () => {
  test("blocks a high-risk PR labelled automerge", () => {
    expect(riskGate(high, ["automerge"], [])).toEqual({
      ok: false,
      message:
        "High risk (gate config: turbo.json) with `automerge`: a high-risk PR merges only after a person looks. Remove `automerge`, get an approving review, or add `automerge-override`.",
    });
  });

  test("passes it once a person approves or adds the override label", () => {
    expect(riskGate(high, ["automerge"], ["funkstyr"]).ok).toBe(true);
    expect(riskGate(high, ["automerge", "automerge-override"], []).ok).toBe(true);
  });

  test("passes a high-risk PR without automerge, and any lower tier with it", () => {
    expect(riskGate(high, [], []).ok).toBe(true);
    expect(riskGate(medium, ["automerge"], []).ok).toBe(true);
  });
});

// The job runs the base branch's copy of this script, and nothing from the PR's head.
describe("the risk workflow", () => {
  const workflow = readFileSync(
    path.join(import.meta.dir, "../.github/workflows/risk.yml"),
    "utf8",
  );

  test("checks out the base commit only", () => {
    const refs = [...workflow.matchAll(/^\s+ref: (.+)$/gm)].map((match) => match[1]);

    expect(refs).toEqual(["${{ github.event.pull_request.base.sha }}"]);
    expect(workflow).not.toContain("head.sha");
    expect(workflow).not.toContain("head.ref");
  });

  test("runs only the gate script, with no install step", () => {
    const runs = [...workflow.matchAll(/^\s+run: (.+)$/gm)].map((match) => match[1]);

    expect(runs).toEqual(["bun scripts/risk-gate.ts"]);
  });
});
