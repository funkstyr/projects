// Pure core of the Flaky triage job (scripts/flaky-triage-run.ts): which
// specs flaked on `main` in more than one run this week, and which issues to
// open, update or reopen for them. Each issue carries a hidden marker with
// its spec's key, so a spec keeps one issue however often the job runs.
import { createHash } from "node:crypto";
import { posix } from "node:path";

import type { FlakyLedger, FlakySpec } from "./flaky-ledger";

export const WINDOW_DAYS = 7;

// More than one run, so a single unlucky run doesn't open an issue.
const MIN_RUNS = 2;

const DAY_MS = 24 * 60 * 60 * 1000;

export type FlakeRun = Pick<FlakyLedger, "runId" | "sha" | "date">;

export type RepeatFlake = { key: string; spec: FlakySpec; runs: Array<FlakeRun> };

export type TriageIssue = {
  number: number;
  state: "OPEN" | "CLOSED";
  /** Why it was closed (`COMPLETED`, `NOT_PLANNED`, `DUPLICATE`); null while open. */
  stateReason: string | null;
  /** When it was closed, ISO 8601; null while open. */
  closedAt: string | null;
  body: string;
};

export type TriageAction =
  | { kind: "create"; title: string; body: string }
  | { kind: "update"; number: number; body: string; reopen: boolean };

/** A spec's identity across runs: line numbers drift, so they're left out. */
export function flakeKey(spec: FlakySpec): string {
  return createHash("sha256")
    .update([spec.project, spec.file, spec.title].join("\0"))
    .digest("hex")
    .slice(0, 12);
}

const marker = (key: string): string => `<!-- flaky-spec: ${key} -->`;

const MARKER = /<!-- flaky-spec: ([0-9a-f]{12}) -->/;

export function keyInBody(body: string): string | null {
  return MARKER.exec(body)?.[1] ?? null;
}

/** Specs that flaked in at least two runs in the window, most runs first. */
export function repeatFlakes(
  ledgers: ReadonlyArray<FlakyLedger>,
  now: Date,
): ReadonlyArray<RepeatFlake> {
  const since = now.getTime() - WINDOW_DAYS * DAY_MS;
  const byKey = new Map<string, RepeatFlake>();

  for (const ledger of ledgers) {
    if (Date.parse(ledger.date) < since) {
      continue;
    }

    for (const spec of ledger.flaky) {
      const key = flakeKey(spec);
      const flake = byKey.get(key) ?? { key, spec, runs: [] };

      if (!flake.runs.some((run) => run.runId === ledger.runId)) {
        flake.runs.push({ runId: ledger.runId, sha: ledger.sha, date: ledger.date });
      }

      byKey.set(key, flake);
    }
  }

  return byKey
    .values()
    .filter((flake) => flake.runs.length >= MIN_RUNS)
    .map((flake): RepeatFlake => {
      flake.runs.sort((a, b) => b.runId - a.runId);

      return flake;
    })
    .toArray()
    .toSorted((a, b) => b.runs.length - a.runs.length || a.key.localeCompare(b.key));
}

/** Keeps a value from breaking out of its code span or table cell. */
const inline = (text: string): string =>
  text
    .replaceAll("`", "'")
    .replaceAll("|", String.raw`\|`)
    .replaceAll("\n", " ");

/**
 * The spec's path from the repo root. Playwright reports `file` relative to
 * the config's top-level testDir (`apps/e2e/tests`), so the `web` project's
 * specs come as `../web-tests/…`.
 */
export function specPath(spec: FlakySpec): string {
  return posix.join("apps/e2e/tests", spec.file);
}

export function issueTitle(spec: FlakySpec): string {
  return `Flaky e2e: [${spec.project}] ${spec.title}`.slice(0, 250);
}

export function issueBody(flake: RepeatFlake, repoUrl: string): string {
  const { spec, runs } = flake;

  return [
    marker(flake.key),
    "",
    `This e2e spec failed and then passed on a retry in **${runs.length} runs** on \`main\` in the last ${WINDOW_DAYS} days. A retry hides it, so CI stays green.`,
    "",
    `- Project: \`${inline(spec.project)}\``,
    `- File: \`${inline(specPath(spec))}\``,
    `- Spec: ${inline(spec.title)}`,
    "",
    "| Run | Commit | When |",
    "| --- | --- | --- |",
    ...runs.map(
      (run) =>
        `| [${run.runId}](${repoUrl}/actions/runs/${run.runId}) | ${run.sha.slice(0, 7)} | ${run.date.slice(0, 16).replace("T", " ")} UTC |`,
    ),
    "",
    "Each run's `playwright-report-<group>` artifact holds the failed attempt's trace. Reproduce it under load before changing the spec (`--repeat-each=5` with CPU throttling, as in #379), and fix the cause rather than raising a timeout.",
    "",
    "_Opened and kept up to date by the Flaky triage workflow (`scripts/flaky-triage-run.ts`), which rewrites this description when the spec flakes again._",
  ].join("\n");
}

// The spec's issue to keep up to date: an open one first, else the latest
// one closed as fixed. An issue closed for any other reason (not planned, a
// duplicate) means someone decided against it, so the spec is left alone.
function issueFor(
  key: string,
  issues: ReadonlyArray<TriageIssue>,
): TriageIssue | "declined" | null {
  const mine = issues.filter((issue) => keyInBody(issue.body) === key);
  const open = mine.find((issue) => issue.state === "OPEN");

  if (open !== undefined) {
    return open;
  }

  if (mine.some((issue) => issue.stateReason !== "COMPLETED")) {
    return "declined";
  }

  return mine.toSorted((a, b) => b.number - a.number)[0] ?? null;
}

// A spec whose issue was closed as fixed has regressed only if it flaked
// after the close: the runs before it are what the fix was for.
function flakedSince(flake: RepeatFlake, closedAt: string | null): boolean {
  const closed = closedAt === null ? Number.NEGATIVE_INFINITY : Date.parse(closedAt);

  return flake.runs.some((run) => Date.parse(run.date) > closed);
}

/** What to do on GitHub for each repeat-flaky spec. */
export function triagePlan(
  flakes: ReadonlyArray<RepeatFlake>,
  issues: ReadonlyArray<TriageIssue>,
  repoUrl: string,
): ReadonlyArray<TriageAction> {
  return flakes.flatMap((flake): Array<TriageAction> => {
    const body = issueBody(flake, repoUrl);
    const existing = issueFor(flake.key, issues);

    if (existing === "declined") {
      return [];
    }

    if (existing === null) {
      return [{ kind: "create", title: issueTitle(flake.spec), body }];
    }

    const reopen = existing.state === "CLOSED";

    if (reopen ? !flakedSince(flake, existing.closedAt) : existing.body === body) {
      return [];
    }

    return [{ kind: "update", number: existing.number, body, reopen }];
  });
}
