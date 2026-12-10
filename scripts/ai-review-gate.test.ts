import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";

import { aiReviewGate, awaitReview, REVIEW_WAIT_MS, REVIEWER } from "./ai-review-gate";
import type { PullState } from "./ai-review-gate";

const HEAD = "b4dbf374";

const pull = (overrides: Partial<PullState>): PullState => ({
  labels: ["automerge"],
  headSha: HEAD,
  runs: [],
  ...overrides,
});

const done = (conclusion: string) => ({ status: "completed", conclusion });

describe("aiReviewGate", () => {
  test("passes a PR without automerge: nothing merges it on its own", () => {
    expect(aiReviewGate(pull({ labels: [] }), 0).state).toBe("pass");
  });

  // #586's shape: reviewed at its first commit, then a fix pushed. A review of older code
  // says nothing about the head, so automerge waits for a run on the head itself.
  test("waits while the reviewer hasn't run on the head commit", () => {
    expect(aiReviewGate(pull({}), 60_000)).toEqual({
      state: "wait",
      message: `Waiting for ${REVIEWER} to review ${HEAD} (no run on it yet).`,
    });
  });

  test("waits while its run on the head is still going", () => {
    const runs = [{ status: "in_progress", conclusion: null }];

    expect(aiReviewGate(pull({ runs }), 60_000).message).toBe(
      `Waiting for ${REVIEWER} to review ${HEAD} (its run on it is still going).`,
    );
  });

  // A clean re-review ("No new issues") posts no PR review, only its check run: #586's and
  // #583's last commits. The finished run is the signal, review or not.
  test("passes once its run on the head commit has finished", () => {
    expect(aiReviewGate(pull({ runs: [done("success")] }), 60_000).state).toBe("pass");
  });

  // The reviewer doesn't always finish (#582's run was cancelled), so the wait has an end.
  test("fails once the wait is over, saying what happened and how to go on", () => {
    expect(aiReviewGate(pull({ runs: [done("cancelled")] }), REVIEW_WAIT_MS)).toEqual({
      state: "fail",
      message: `No ${REVIEWER} review of ${HEAD} after 20 minutes (its run on it ended cancelled). A person reviews the head and adds \`automerge-override\`, or removes \`automerge\`.`,
    });
  });

  test("passes with automerge-override, whatever the runs", () => {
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
    const states = [
      pull({}),
      pull({ runs: [{ status: "in_progress", conclusion: null }] }),
      pull({ runs: [done("success")] }),
    ];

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

  // With no install, a package import would make Bun fetch it from npm at run time. Every
  // specifier counts: wrapped imports, `export … from` and side-effect `import "x"` too.
  test("its script reaches no package: only relative modules and node: built-ins", () => {
    const seen = new Set<string>();
    const bare: Array<string> = [];

    const walk = (file: string): void => {
      if (seen.has(file)) {
        return;
      }

      seen.add(file);

      const source = readFileSync(file, "utf8");

      for (const [, specifier = ""] of source.matchAll(/(?:from|import)\s*["']([^"']+)["']/g)) {
        if (specifier.startsWith(".")) {
          walk(path.join(path.dirname(file), `${specifier}.ts`));
        } else if (!specifier.startsWith("node:")) {
          bare.push(`${path.basename(file)}: ${specifier}`);
        }
      }
    };

    walk(path.join(import.meta.dir, "ai-review-gate.ts"));

    expect(bare).toEqual([]);
    expect(seen.size).toBeGreaterThan(1);
  });

  test("runs only the gate script, with no install step", () => {
    const runs = [...workflow.matchAll(/^\s+run: (.+)$/gm)].map((match) => match[1]);

    expect(runs).toEqual(["bun scripts/ai-review-gate.ts"]);
  });
});
