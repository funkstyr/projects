import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";

import { aiReviewGate, awaitReview, REVIEW_WAIT_MS, REVIEWER } from "./ai-review-gate";
import type { PullState } from "./ai-review-gate";

const HEAD = "b4dbf374";
const OLDER = "c5a03150";

const pull = (overrides: Partial<PullState>): PullState => ({
  labels: ["automerge"],
  headSha: HEAD,
  reviews: [],
  ...overrides,
});

describe("aiReviewGate", () => {
  test("passes a PR without automerge: nothing merges it on its own", () => {
    expect(aiReviewGate(pull({ labels: [] }), 0).state).toBe("pass");
  });

  // #586's shape: reviewed at its first commit, then a fix pushed. A review of older code
  // says nothing about the head, so automerge waits.
  test("waits while the only review is of an older commit", () => {
    const reviews = [{ login: REVIEWER, commitId: OLDER }];

    expect(aiReviewGate(pull({ reviews }), 60_000)).toEqual({
      state: "wait",
      message: `Waiting for ${REVIEWER} to review ${HEAD} (its latest review is of ${OLDER}).`,
    });
  });

  test("passes once the reviewer has reviewed the head commit", () => {
    const reviews = [
      { login: REVIEWER, commitId: OLDER },
      { login: REVIEWER, commitId: HEAD },
    ];

    expect(aiReviewGate(pull({ reviews }), 60_000).state).toBe("pass");
  });

  test("counts only the reviewer's own review of the head, not anyone's", () => {
    const reviews = [{ login: "someone", commitId: HEAD }];

    expect(aiReviewGate(pull({ reviews }), 60_000).state).toBe("wait");
  });

  // The reviewer skips some pushes (#582 got no review at all), so the wait has an end.
  test("fails once the wait is over, saying how to go on", () => {
    expect(aiReviewGate(pull({}), REVIEW_WAIT_MS)).toEqual({
      state: "fail",
      message: `No ${REVIEWER} review of ${HEAD} after 20 minutes (it skips some pushes). A person reviews the head and adds \`automerge-override\`, or removes \`automerge\`.`,
    });
  });

  test("passes with automerge-override, whatever the reviews", () => {
    expect(aiReviewGate(pull({ labels: ["automerge", "automerge-override"] }), 0).state).toBe(
      "pass",
    );
  });
});

// A clock whose sleep only moves time forward.
const clock = () => {
  let now = 0;

  return {
    now: () => now,
    sleep: async (ms: number) => {
      now += ms;
    },
  };
};

describe("awaitReview", () => {
  test("polls until the head's review arrives, then passes", async () => {
    const states = [pull({}), pull({}), pull({ reviews: [{ login: REVIEWER, commitId: HEAD }] })];
    let polls = 0;

    const result = await awaitReview(() => states[Math.min(polls++, 2)]!, clock());

    expect(result.state).toBe("pass");
    expect(polls).toBe(3);
  });

  test("gives up after the wait when no review comes", async () => {
    const result = await awaitReview(() => pull({}), clock());

    expect(result.state).toBe("fail");
  });
});

// Like the risk check: the job runs the base branch's copy of this script, and nothing from
// the PR's head.
describe("the ai-review workflow", () => {
  const workflow = readFileSync(
    path.join(import.meta.dir, "../.github/workflows/ai-review.yml"),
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

    expect(runs).toEqual(["bun scripts/ai-review-gate.ts"]);
  });
});
