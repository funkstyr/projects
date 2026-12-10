// The lint suppression budget: counts the repo's disable directives per rule and checks them
// against lint-suppression-budget.json (rules in scripts/suppression-budget.ts). `--update`
// rewrites the file from the current counts.
//
// oxlint does the counting: `local/disable-directive-inventory`, off in the repo's config, is
// turned on alone over the files `bun lint` reads, so only real comments count, never
// directive text a test holds in a string.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";

import config from "../oxlint.config.ts";
import { checkBudget, countSuppressions, renderBudget, toBudget } from "./suppression-budget";
import type { Budget } from "./suppression-budget";

const ROOT = join(import.meta.dir, "..");

const BUDGET_FILE = join(ROOT, "lint-suppression-budget.json");

// The repo's pinned oxlint.
const OXLINT = join(ROOT, "node_modules/.bin/oxlint");

const outputSchema = z.object({ diagnostics: z.array(z.object({ message: z.string() })) });

const budgetSchema = z.record(z.string(), z.number().int().nonnegative());

function inventory(): Budget {
  const dir = mkdtempSync(join(tmpdir(), "suppression-budget-"));

  try {
    const rc = join(dir, ".oxlintrc.json");

    writeFileSync(
      rc,
      JSON.stringify({
        ignorePatterns: config.ignorePatterns,
        jsPlugins: [{ name: "local", specifier: join(ROOT, "tools/oxlint/local/index.ts") }],
        categories: { correctness: "off" },
        rules: { "local/disable-directive-inventory": "warn" },
      }),
    );

    const run = Bun.spawnSync([OXLINT, "-c", rc, "--format=json"], { cwd: ROOT, stderr: "pipe" });
    const output = outputSchema.parse(JSON.parse(run.stdout.toString()));

    return countSuppressions(output.diagnostics.map((d) => d.message));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const counts = inventory();

if (process.argv.includes("--update")) {
  writeFileSync(BUDGET_FILE, `${JSON.stringify(toBudget(counts), null, 2)}\n`);
  console.log(`lint-suppression-budget.json: ${Object.keys(counts).length} rules updated`);
} else {
  const budget = budgetSchema.parse(JSON.parse(readFileSync(BUDGET_FILE, "utf8")));
  const result = checkBudget(budget, counts);
  const report = renderBudget(result);

  if (result.over.length > 0) {
    console.error(report);
    process.exit(1);
  }

  console.log(report === "" ? "lint suppressions match the budget" : report);
}
