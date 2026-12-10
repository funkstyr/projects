#!/usr/bin/env bun
/**
 * The Flaky triage job (`.github/workflows/flaky-triage.yml`):
 *
 *   bun scripts/flaky-triage-run.ts [--dry-run]
 *
 * Downloads the `flaky-ledger-*` artifacts of the last week's CI runs on
 * `main`, finds the specs that flaked in more than one run
 * (scripts/flaky-triage.ts), and opens a `needs-triage` + `flaky-e2e` issue
 * for each, or updates the one it opened before (reopening it if it was
 * closed as fixed). `--dry-run` prints the plan and changes nothing. Needs
 * `gh` signed in with actions: read and issues: write.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";

import { ledgerSchema } from "./flaky-ledger";
import type { FlakyLedger } from "./flaky-ledger";
import { repeatFlakes, triagePlan, WINDOW_DAYS } from "./flaky-triage";
import type { TriageAction } from "./flaky-triage";

const LABEL = "flaky-e2e";
const TRIAGE_LABEL = "needs-triage";

const gh = async (args: Array<string>, stdin?: string): Promise<string> => {
  const proc = Bun.spawn(["gh", ...args], {
    stdin: stdin === undefined ? "ignore" : new TextEncoder().encode(stdin),
    stdout: "pipe",
    stderr: "pipe",
  });

  const out = await new Response(proc.stdout).text();
  const err = await new Response(proc.stderr).text();
  const code = await proc.exited;

  if (code !== 0) {
    throw new Error(`gh ${args.slice(0, 2).join(" ")} failed: ${err.trim()}`);
  }

  return out;
};

const runsSchema = z.array(z.object({ databaseId: z.number() }));

const issuesSchema = z.array(
  z.object({
    number: z.number(),
    state: z.enum(["OPEN", "CLOSED"]),
    stateReason: z
      .string()
      .nullish()
      .transform((reason) => reason ?? null),
    closedAt: z
      .string()
      .nullish()
      .transform((at) => (at === "" || at === undefined ? null : at)),
    body: z.string(),
  }),
);

async function recentRunIds(now: Date): Promise<Array<number>> {
  const since = new Date(now.getTime() - WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const out = await gh([
    "run",
    "list",
    "--workflow",
    "ci.yml",
    "--branch",
    "main",
    "--event",
    "push",
    "--created",
    `>=${since.toISOString().slice(0, 10)}`,
    "--limit",
    "300",
    "--json",
    "databaseId",
  ]);

  return runsSchema.parse(JSON.parse(out)).map((run) => run.databaseId);
}

// A run without ledgers (e2e skipped, cancelled or still running) has
// nothing to download, which `gh` reports as an error: skip it.
async function downloadLedgers(runIds: ReadonlyArray<number>, dir: string): Promise<void> {
  for (const runId of runIds) {
    try {
      // eslint-disable-next-line no-await-in-loop -- one download at a time stays well inside the API rate limit
      await gh([
        "run",
        "download",
        String(runId),
        "--pattern",
        "flaky-ledger-*",
        "--dir",
        join(dir, String(runId)),
      ]);
    } catch {
      console.log(`run ${runId}: no ledger`);
    }
  }
}

async function readLedgers(dir: string): Promise<Array<FlakyLedger>> {
  const ledgers: Array<FlakyLedger> = [];

  for await (const path of new Bun.Glob("**/*.json").scan({ cwd: dir, absolute: true })) {
    const parsed = ledgerSchema.safeParse(await Bun.file(path).json());

    if (parsed.success) {
      ledgers.push(parsed.data);
    } else {
      console.warn(`skipping ${path}: not a flaky ledger`);
    }
  }

  return ledgers;
}

async function apply(action: TriageAction): Promise<void> {
  if (action.kind === "create") {
    const url = await gh(
      [
        "issue",
        "create",
        "--title",
        action.title,
        "--body-file",
        "-",
        "--label",
        LABEL,
        "--label",
        TRIAGE_LABEL,
      ],
      action.body,
    );

    console.log(`opened ${url.trim()}`);

    return;
  }

  await gh(["issue", "edit", String(action.number), "--body-file", "-"], action.body);

  if (action.reopen) {
    await gh([
      "issue",
      "reopen",
      String(action.number),
      "--comment",
      "Flaked again on `main` after this was closed: reopened by Flaky triage.",
    ]);
    await gh(["issue", "edit", String(action.number), "--add-label", TRIAGE_LABEL]);
  }

  console.log(`${action.reopen ? "reopened" : "updated"} #${action.number}`);
}

const main = async (): Promise<void> => {
  const { values } = parseArgs({ options: { "dry-run": { type: "boolean", default: false } } });
  const now = new Date();
  const dir = await mkdtemp(join(tmpdir(), "flaky-ledgers-"));

  try {
    await downloadLedgers(await recentRunIds(now), dir);

    const flakes = repeatFlakes(await readLedgers(dir), now);
    const repo = (await gh(["repo", "view", "--json", "url", "--jq", ".url"])).trim();

    const issues = issuesSchema.parse(
      JSON.parse(
        await gh([
          "issue",
          "list",
          "--label",
          LABEL,
          "--state",
          "all",
          "--limit",
          "500",
          "--json",
          "number,state,stateReason,closedAt,body",
        ]),
      ),
    );

    const plan = triagePlan(flakes, issues, repo);

    console.log(
      `${flakes.length} spec(s) flaked in more than one run in ${WINDOW_DAYS} days; ${plan.length} issue change(s).`,
    );

    if (values["dry-run"]) {
      console.log(JSON.stringify(plan, null, 2));

      return;
    }

    if (plan.length > 0) {
      await gh([
        "label",
        "create",
        LABEL,
        "--color",
        "D93F0B",
        "--description",
        "An e2e spec that passes only on a retry on main",
        "--force",
      ]);
    }

    for (const action of plan) {
      // eslint-disable-next-line no-await-in-loop -- issues are opened in order, one API call at a time
      await apply(action);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

if (import.meta.main) {
  await main();
}
