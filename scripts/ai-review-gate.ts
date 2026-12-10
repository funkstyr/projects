#!/usr/bin/env bun
/**
 * The `ai-review` CI check (.github/workflows/ai-review.yml): a PR labelled `automerge` waits
 * until the AI reviewer has reviewed its head commit, so GitHub's auto-merge can't land code
 * no review has seen. The reviewer skips some pushes, so the wait ends: after REVIEW_WAIT_MS
 * it fails and asks for a person (`automerge-override`). Its findings are the agent's to fix
 * or file before `automerge` goes on (work-issue skill); this check only waits for them.
 *
 * Like the risk check, the workflow runs this file from the base commit and reads the PR only
 * through the GitHub API.
 *
 *   PR_NUMBER=<n> GH_REPO=<owner/repo> bun scripts/ai-review-gate.ts
 */
import { OVERRIDE_LABEL } from "./risk-gate";

export const REVIEWER = "pullfrog[bot]";

export const REVIEW_WAIT_MS = 20 * 60_000;

const POLL_MS = 30_000;

export type Review = { login: string; commitId: string };

export type PullState = {
  labels: ReadonlyArray<string>;
  headSha: string;
  reviews: ReadonlyArray<Review>;
};

export type ReviewGateResult = { state: "pass" | "wait" | "fail"; message: string };

const short = (sha: string): string => sha.slice(0, 8);

export function aiReviewGate(pull: PullState, waitedMs: number): ReviewGateResult {
  const head = short(pull.headSha);

  if (!pull.labels.includes("automerge")) {
    return { state: "pass", message: "AI review: no `automerge`, nothing to wait for." };
  }

  if (pull.labels.includes(OVERRIDE_LABEL)) {
    return { state: "pass", message: `AI review: wait skipped by \`${OVERRIDE_LABEL}\`.` };
  }

  const own = pull.reviews.filter((review) => review.login === REVIEWER);

  if (own.some((review) => review.commitId === pull.headSha)) {
    return { state: "pass", message: `AI review: ${REVIEWER} reviewed ${head}.` };
  }

  if (waitedMs >= REVIEW_WAIT_MS) {
    return {
      state: "fail",
      message: `No ${REVIEWER} review of ${head} after ${REVIEW_WAIT_MS / 60_000} minutes (it skips some pushes). A person reviews the head and adds \`${OVERRIDE_LABEL}\`, or removes \`automerge\`.`,
    };
  }

  const latest = own.at(-1);

  const seen =
    latest === undefined
      ? "it hasn't reviewed this PR yet"
      : `its latest review is of ${short(latest.commitId)}`;

  return { state: "wait", message: `Waiting for ${REVIEWER} to review ${head} (${seen}).` };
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
  const [headSha = ""] = gh("pr", "view", pr, "--json", "headRefOid", "--jq", ".headRefOid");
  const labels = gh("pr", "view", pr, "--json", "labels", "--jq", ".labels[].name");

  const reviews = gh(
    "api",
    "--paginate",
    `repos/${repo}/pulls/${pr}/reviews`,
    "--jq",
    String.raw`.[] | "\(.user.login)\t\(.commit_id)"`,
  ).map((line) => {
    const [login = "", commitId = ""] = line.split("\t");

    return { login, commitId };
  });

  return { labels, headSha, reviews };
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
