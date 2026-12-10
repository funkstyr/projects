// The lint suppression budget: counts the repo's disable directives per rule
// (scripts/suppression-inventory.ts) and checks them against lint-suppression-budget.json
// (rules in scripts/suppression-budget.ts). `--update` rewrites the file from the current counts.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

import { checkBudget, renderBudget, toBudget } from "./suppression-budget";
import { inventory } from "./suppression-inventory";

const BUDGET_FILE = join(import.meta.dir, "..", "lint-suppression-budget.json");

const budgetSchema = z.record(z.string(), z.number().int().nonnegative());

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
