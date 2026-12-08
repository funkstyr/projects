#!/usr/bin/env bun
/**
 * The `risk` CI check (.github/workflows/risk.yml): a high-risk PR (risk-tier.ts) labelled
 * `automerge` fails until a person approves it or adds `automerge-override`. The workflow
 * runs this file from the base commit and reads the PR only through the GitHub API, so no
 * code from the PR runs.
 *
 *   PR_NUMBER=<n> GH_REPO=<owner/repo> bun scripts/risk-gate.ts
 */
import { parseNumstat, riskTier } from "./risk-tier";
import type { RiskTier } from "./risk-tier";

export const OVERRIDE_LABEL = "automerge-override";

export type GateResult = { ok: boolean; message: string };

export function riskGate(
  risk: RiskTier,
  labels: ReadonlyArray<string>,
  approvedBy: ReadonlyArray<string>,
): GateResult {
  const summary = `${risk.tier} risk (${risk.reason})`;

  if (risk.tier !== "high" || !labels.includes("automerge")) {
    return { ok: true, message: `Risk: ${summary}.` };
  }

  if (labels.includes(OVERRIDE_LABEL)) {
    return { ok: true, message: `Risk: ${summary}, automerge allowed by \`${OVERRIDE_LABEL}\`.` };
  }

  if (approvedBy.length > 0) {
    return { ok: true, message: `Risk: ${summary}, approved by ${approvedBy.join(", ")}.` };
  }

  return {
    ok: false,
    message: `High risk (${risk.reason}) with \`automerge\`: a high-risk PR merges only after a person looks. Remove \`automerge\`, get an approving review, or add \`${OVERRIDE_LABEL}\`.`,
  };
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

const main = (): void => {
  const pr = process.env["PR_NUMBER"];
  const repo = process.env["GH_REPO"];

  if (pr === undefined || repo === undefined) {
    throw new Error("PR_NUMBER and GH_REPO are required");
  }

  // Each changed file as numstat (added, deleted, path); a rename's old path counts too.
  const files = gh(
    "api",
    "--paginate",
    `repos/${repo}/pulls/${pr}/files`,
    "--jq",
    String.raw`.[] | "\(.additions)\t\(.deletions)\t\(.filename)", (select(.previous_filename) | "0\t0\t\(.previous_filename)")`,
  );

  const labels = gh("pr", "view", pr, "--json", "labels", "--jq", ".labels[].name");

  const approvedBy = gh(
    "pr",
    "view",
    pr,
    "--json",
    "latestReviews",
    "--jq",
    '.latestReviews[] | select(.state == "APPROVED") | .author.login',
  );

  const result = riskGate(riskTier(parseNumstat(files.join("\n"))), labels, approvedBy);

  if (!result.ok) {
    console.error(result.message);
    process.exit(1);
  }

  console.warn(result.message);
};

if (import.meta.main) {
  main();
}
