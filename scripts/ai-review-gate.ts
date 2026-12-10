#!/usr/bin/env bun
/**
 * The `ai-review` CI check (.github/workflows/ai-review.yml): a PR labelled `automerge` waits
 * until the AI reviewer (Pullfrog) has finished a run on its head commit, so GitHub's
 * auto-merge can't land code no review has seen. The signal is the reviewer's `pullfrog` check
 * run on that commit, not a PR review: a clean re-review ("No new issues") posts no review,
 * and a check run's commit is fixed when it starts, where a review is stamped with whatever
 * the head is when it posts. The reviewer doesn't always finish (a run gets cancelled), so the
 * wait ends: after REVIEW_WAIT_MS it fails and asks for a person (`automerge-override`).
 * Dealing with the findings is the agent's job before `automerge` goes on (work-issue skill);
 * this check only waits for the review.
 *
 * Like the risk check, the workflow runs this file from the base commit and reads the PR only
 * through the GitHub API.
 *
 *   PR_NUMBER=<n> GH_REPO=<owner/repo> bun scripts/ai-review-gate.ts
 */
import { OVERRIDE_LABEL } from "./risk-gate";

// The reviewer's GitHub App, and the name of the check run it posts on each commit it reviews.
export const REVIEWER = "pullfrog";

export const REVIEW_WAIT_MS = 20 * 60_000;

const POLL_MS = 30_000;

// One of the reviewer's check runs on the head commit.
export type ReviewerRun = { status: string; conclusion: string | null };

export type PullState = {
  labels: ReadonlyArray<string>;
  headSha: string;
  runs: ReadonlyArray<ReviewerRun>;
};

export type ReviewGateResult = { state: "pass" | "wait" | "fail"; message: string };

const short = (sha: string): string => sha.slice(0, 8);

function runSoFar(runs: ReadonlyArray<ReviewerRun>): string {
  const latest = runs.at(-1);

  if (latest === undefined) {
    return "no run on it yet";
  }

  return latest.status === "completed"
    ? `its run on it ended ${latest.conclusion ?? "without a conclusion"}`
    : "its run on it is still going";
}

export function aiReviewGate(pull: PullState, waitedMs: number): ReviewGateResult {
  const head = short(pull.headSha);

  if (!pull.labels.includes("automerge")) {
    return { state: "pass", message: "AI review: no `automerge`, nothing to wait for." };
  }

  if (pull.labels.includes(OVERRIDE_LABEL)) {
    return { state: "pass", message: `AI review: wait skipped by \`${OVERRIDE_LABEL}\`.` };
  }

  if (pull.runs.some((run) => run.status === "completed" && run.conclusion === "success")) {
    return { state: "pass", message: `AI review: ${REVIEWER} reviewed ${head}.` };
  }

  if (waitedMs >= REVIEW_WAIT_MS) {
    return {
      state: "fail",
      message: `No ${REVIEWER} review of ${head} after ${REVIEW_WAIT_MS / 60_000} minutes (${runSoFar(pull.runs)}). A person reviews the head and adds \`${OVERRIDE_LABEL}\`, or removes \`automerge\`.`,
    };
  }

  return {
    state: "wait",
    message: `Waiting for ${REVIEWER} to review ${head} (${runSoFar(pull.runs)}).`,
  };
}

export type Clock = { now: () => number; sleep: (ms: number) => Promise<void> };

// Polls the PR until the gate passes or fails. A review arriving also starts a fresh run
// (`pull_request_review`), which cancels this one; polling covers a review that lands while
// this run is still starting up.
export function awaitReview(poll: () => PullState, clock: Clock): Promise<ReviewGateResult> {
  const start = clock.now();

  const step = async (): Promise<ReviewGateResult> => {
    const result = aiReviewGate(poll(), clock.now() - start);

    if (result.state !== "wait") {
      return result;
    }

    console.warn(result.message);

    await clock.sleep(POLL_MS);

    return step();
  };

  return step();
}

function gh(...args: Array<string>): Array<string> {
  const proc = Bun.spawnSync(["gh", ...args]);

  if (proc.exitCode !== 0) {
    throw new Error(`gh ${args.join(" ")} failed: ${proc.stderr.toString().trim()}`);
  }

  return proc.stdout
    .toString()
    .split("\n")
    .filter((line) => line !== "");
}

function readPull(repo: string, pr: string): PullState {
  const [headSha = "", ...labels] = gh(
    "pr",
    "view",
    pr,
    "--json",
    "headRefOid,labels",
    "--jq",
    ".headRefOid, .labels[].name",
  );

  // Only the reviewer's own app counts: any workflow could name a job `pullfrog`.
  const runs = gh(
    "api",
    `repos/${repo}/commits/${headSha}/check-runs?check_name=${REVIEWER}`,
    "--jq",
    String.raw`.check_runs[] | select(.app.slug == "${REVIEWER}") | "\(.status)\t\(.conclusion // "")"`,
  ).map((line) => {
    const [status = "", conclusion = ""] = line.split("\t");

    return { status, conclusion: conclusion === "" ? null : conclusion };
  });

  return { labels, headSha, runs };
}

const main = async (): Promise<void> => {
  const pr = process.env["PR_NUMBER"];
  const repo = process.env["GH_REPO"];

  if (pr === undefined || repo === undefined) {
    throw new Error("PR_NUMBER and GH_REPO are required");
  }

  const result = await awaitReview(() => readPull(repo, pr), { now: Date.now, sleep: Bun.sleep });

  if (result.state === "fail") {
    console.error(result.message);
    process.exit(1);
  }

  console.warn(result.message);
};

if (import.meta.main) {
  await main();
}
